#!/bin/bash

# WhaTap MXQL 빠른 실행 스크립트
# 사용법: ./quick-run.sh "프롬프트"
# 또는: ./quick-run.sh --file prompts/session-analysis.txt

MCP_CONFIG="$HOME/.claude/mcp/whatap-mxql.json"
PROMPT_DIR="$(dirname "$0")/prompts"

# MCP 설정 파일 확인
if [ ! -f "$MCP_CONFIG" ]; then
  echo "❌ MCP 설정 파일을 찾을 수 없습니다: $MCP_CONFIG"
  echo "설치 가이드를 참조하세요: ./MCP_INSTALLATION.md"
  exit 1
fi

# 인자 확인
if [ $# -eq 0 ]; then
  echo "사용법:"
  echo "  ./quick-run.sh \"프롬프트\""
  echo "  ./quick-run.sh --file prompts/session-analysis.txt"
  echo ""
  echo "사용 가능한 프롬프트 파일:"
  ls -1 "$PROMPT_DIR"/*.txt 2>/dev/null | sed 's/.*\//  - /'
  exit 1
fi

# 파일에서 프롬프트 읽기
if [ "$1" = "--file" ] || [ "$1" = "-f" ]; then
  if [ -z "$2" ]; then
    echo "❌ 프롬프트 파일을 지정하세요"
    exit 1
  fi
  PROMPT_FILE="$2"
  if [ ! -f "$PROMPT_FILE" ]; then
    echo "❌ 파일을 찾을 수 없습니다: $PROMPT_FILE"
    exit 1
  fi
  PROMPT=$(cat "$PROMPT_FILE")
else
  PROMPT="$*"
fi

# Claude CLI 실행
echo "🚀 WhaTap MXQL 쿼리 실행 중..."
echo "📝 프롬프트: $PROMPT"
echo ""

claude \
  --mcp-config "$MCP_CONFIG" \
  --dangerously-skip-permissions \
  "$PROMPT"
