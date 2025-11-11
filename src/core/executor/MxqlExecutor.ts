/**
 * MxqlExecutor - High-level MXQL Query Executor
 *
 * Provides convenient methods for executing MXQL queries
 */

import type { QueryOptions, QueryResult, WhaTapResponse } from '../types';
import { WhatapClient } from '../client/WhatapClient';

/**
 * Time range helper for queries
 */
export interface TimeRange {
  start: Date | number;
  end: Date | number;
}

/**
 * Common query presets
 */
export const TimeRanges = {
  /**
   * Last hour
   */
  lastHour: (): TimeRange => ({
    start: Date.now() - 3600000,
    end: Date.now(),
  }),

  /**
   * Last 24 hours
   */
  last24Hours: (): TimeRange => ({
    start: Date.now() - 86400000,
    end: Date.now(),
  }),

  /**
   * Last 7 days
   */
  last7Days: (): TimeRange => ({
    start: Date.now() - 7 * 86400000,
    end: Date.now(),
  }),

  /**
   * Custom time range
   */
  custom: (start: Date | number, end: Date | number): TimeRange => ({
    start: typeof start === 'number' ? start : start.getTime(),
    end: typeof end === 'number' ? end : end.getTime(),
  }),
};

/**
 * MxqlExecutor provides high-level methods for executing MXQL queries
 */
export class MxqlExecutor {
  private client: WhatapClient;

  constructor(client: WhatapClient) {
    this.client = client;
  }

  /**
   * Execute MXQL query with automatic time conversion
   *
   * @param pcode - Project code
   * @param mql - MXQL query string
   * @param timeRange - Time range (default: last hour)
   * @param limit - Result limit (default: 100)
   * @returns Query result with metadata
   */
  async execute(
    pcode: number,
    mql: string,
    timeRange?: TimeRange,
    limit: number = 100
  ): Promise<QueryResult> {
    const startTime = Date.now();
    const range = timeRange || TimeRanges.lastHour();

    const options: QueryOptions = {
      pcode,
      mql,
      stime: typeof range.start === 'number' ? range.start : range.start.getTime(),
      etime: typeof range.end === 'number' ? range.end : range.end.getTime(),
      limit,
    };

    const response = await this.client.executeMxql(options);
    const executionTime = Date.now() - startTime;

    return {
      data: Array.isArray(response.data) ? response.data : [],
      rowCount: Array.isArray(response.data) ? response.data.length : 0,
      executionTimeMs: executionTime,
      query: options,
    };
  }

  /**
   * Execute MXQL query for last hour
   */
  async executeLastHour(
    pcode: number,
    mql: string,
    limit: number = 100
  ): Promise<QueryResult> {
    return this.execute(pcode, mql, TimeRanges.lastHour(), limit);
  }

  /**
   * Execute MXQL query for last 24 hours
   */
  async executeLast24Hours(
    pcode: number,
    mql: string,
    limit: number = 100
  ): Promise<QueryResult> {
    return this.execute(pcode, mql, TimeRanges.last24Hours(), limit);
  }

  /**
   * Execute MXQL query for last 7 days
   */
  async executeLast7Days(
    pcode: number,
    mql: string,
    limit: number = 100
  ): Promise<QueryResult> {
    return this.execute(pcode, mql, TimeRanges.last7Days(), limit);
  }

  /**
   * Get category data (convenience method)
   *
   * @param pcode - Project code
   * @param category - Category name (e.g., 'app_counter', 'app_user', 'rum_session_count')
   * @param timeRange - Time range
   * @param limit - Result limit
   */
  async getCategory(
    pcode: number,
    category: string,
    timeRange?: TimeRange,
    limit: number = 100
  ): Promise<QueryResult> {
    // Check if this is a RUM (Browser) category
    const isRumCategory = category.startsWith('rum_');

    if (isRumCategory) {
      // For RUM categories, use the advanced MXQL pipeline with multiple time aggregations
      const mxql = this.buildRumCategoryQuery(category);
      return this.execute(pcode, mxql, timeRange, limit);
    }

    // For non-RUM categories, use simple CATEGORY query
    return this.execute(pcode, `CATEGORY ${category}`, timeRange, limit);
  }

  /**
   * Build advanced MXQL query for RUM categories
   *
   * RUM data is stored in multiple time-aggregated categories:
   * - Base category (e.g., rum_session_count): Last 6 hours
   * - {m5} category: 5-minute aggregation for last 3 days
   * - {h1} category: 1-hour aggregation for unlimited time
   *
   * @param category - Base category name (e.g., 'rum_session_count')
   * @returns Complete MXQL pipeline query
   */
  private buildRumCategoryQuery(category: string): string {
    // Determine the metric field based on category name
    const metricField = this.getRumMetricField(category);

    return `HEADER { "pname$":"#","${metricField}$":"#","oid$":"#" }
CATEGORY {"${category}":6h, "${category}{m5}":3d, "${category}{h1}":unlimit}
TAGLOAD { backward: true }
INJECT default
UPDATE { key: ["${metricField}"], value: $TIME_MERGE_PLACE }
SELECT ["pcode","pname","${metricField}","oid"]
CREATE { key: _id_, expr: "pcode+'_'+oid" }
GROUP { timeunit: 5s, pk:_id_ }
FIRST-ONLY { key: _id_ }
UPDATE { key: ["${metricField}"], value: $OBJECT_MERGE_PLACE }
INJECT default`;
  }

  /**
   * Get the primary metric field name for a RUM category
   *
   * @param category - RUM category name
   * @returns Metric field name
   */
  private getRumMetricField(category: string): string {
    // Map category names to their primary metric fields
    const categoryMetricMap: Record<string, string> = {
      'rum_session_count': 'sessionCount',
      'rum_session_user_count': 'userCount',
      'rum_page_load_each_page': 'pageLoadTime',
      'rum_ajax_each_page': 'ajaxTime',
      'rum_error_total_each_page': 'errorCount',
      'rum_web_vitals_each_page': 'webVitals',
      'rum_page_load_browser_each_page': 'browserLoadTime',
      'rum_page_load_device_each_page': 'deviceLoadTime',
      'rum_page_load_os_each_page': 'osLoadTime',
      'rum_resource_each_page': 'resourceTime',
      'rum_router_change_each_page': 'routerChangeTime',
      'rum_user_event': 'eventCount',
      'rum_country_region_each_page': 'regionData',
      'rum_page_load_ajax_each_page': 'ajaxLoadTime',
      'rum_page_load_resource_each_page': 'resourceLoadTime',
    };

    // Return the mapped field, or fallback to a generic field name
    return categoryMetricMap[category] || 'value';
  }

  /**
   * Execute raw MXQL and return WhaTap response directly
   * (for advanced users who need full response details)
   */
  async executeRaw(options: QueryOptions): Promise<WhaTapResponse> {
    return this.client.executeMxql(options);
  }

  /**
   * Validate MXQL syntax (attempt to execute with limit 0)
   *
   * @param pcode - Project code
   * @param mql - MXQL query to validate
   * @returns True if valid, false otherwise
   */
  async validateMxql(pcode: number, mql: string): Promise<boolean> {
    try {
      const response = await this.client.executeMxql({
        pcode,
        mql,
        stime: Date.now() - 60000,
        etime: Date.now(),
        limit: 0,
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  }
}
