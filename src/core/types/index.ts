/**
 * WhaTap MXQL CLI - Core Type Definitions
 *
 * This module contains all shared type definitions used across the application.
 */

// ============================================================================
// Authentication Types
// ============================================================================

/**
 * Login credentials for WhaTap authentication
 */
export interface LoginCredentials {
  email: string;
  password: string;
  serviceUrl?: string;
}

/**
 * Session data stored after successful authentication
 */
export interface Session {
  email: string;
  accountId: number;
  cookies: {
    wa: string;
    jsessionid: string;
  };
  apiToken?: string;
  serviceUrl: string;
  createdAt: Date;
  expiresAt: Date;
}

/**
 * Encrypted session data (for storage)
 */
export interface EncryptedSessionData {
  iv: string;
  encrypted: string;
  authTag: string;
}

// ============================================================================
// MXQL Types
// ============================================================================

/**
 * MXQL query request structure
 */
export interface MxqlRequest {
  type: 'mxql';
  pcode: number;
  params: MxqlParams;
  path: 'text' | 'path';
}

/**
 * MXQL query parameters
 */
export interface MxqlParams {
  mql: string;
  stime: number;
  etime: number;
  limit: number;
  inject?: MxqlInject;
}

/**
 * MXQL variable injection
 */
export interface MxqlInject {
  [key: string]: any;
}

/**
 * MXQL query execution options
 */
export interface QueryOptions {
  pcode: number;
  mql: string;
  stime?: number;
  etime?: number;
  limit?: number;
}

/**
 * MXQL query execution result
 */
export interface QueryResult {
  data: any[];
  rowCount: number;
  executionTimeMs: number;
  query: QueryOptions;
}

// ============================================================================
// Project Types
// ============================================================================

/**
 * WhaTap project information (Open API format)
 */
export interface Project {
  projectCode: number;
  projectName: string;
  productType: string;
  platform?: string;
  status: string;
  createTime?: string;
  apiToken?: string;
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Generic WhaTap API response wrapper
 */
export interface WhaTapResponse<T = any> {
  code: number;
  msg?: string;
  data: T;
  ok: boolean;
}

/**
 * Web login response
 */
export interface WebLoginResponse {
  wa: string;
  jsessionid: string;
  mfaEnabled?: boolean;
}

/**
 * Mobile API login response
 */
export interface MobileLoginResponse {
  accountId: number;
  apiToken: string;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Custom error for authentication failures
 */
export class AuthenticationError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

/**
 * Custom error for API failures
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public response?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Custom error for session management
 */
export class SessionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SessionError';
  }
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Configuration options
 */
export interface Config {
  serviceUrl: string;
  sessionDir: string;
  timeout: number;
}

/**
 * Logger interface
 */
export interface Logger {
  debug(message: string, ...args: any[]): void;
  info(message: string, ...args: any[]): void;
  warn(message: string, ...args: any[]): void;
  error(message: string, ...args: any[]): void;
}
