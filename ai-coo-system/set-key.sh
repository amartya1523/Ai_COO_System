#!/bin/bash
# Usage:
#   bash set-key.sh openai  sk-proj-xxxxxxxxxxxxxxxx
#   bash set-key.sh gemini  AIzaSy-xxxxxxxxxxxxxxxx

PROVIDER="$1"
KEY="$2"
ENV_FILE="/Users/amartyavikramsingh/Desktop/GEN Ai/ai-coo-system/backend/.env"

if [ -z "$PROVIDER" ] || [ -z "$KEY" ]; then
  echo "Usage: bash set-key.sh <openai|gemini> <your-api-key>"
  exit 1
fi

if [ "$PROVIDER" = "openai" ]; then
  sed -i '' "s|^OPENAI_API_KEY=.*|OPENAI_API_KEY=${KEY}|" "$ENV_FILE"
  sed -i '' "s|^AI_PROVIDER=.*|AI_PROVIDER=openai|" "$ENV_FILE"
  echo "✅ OpenAI key saved"
elif [ "$PROVIDER" = "gemini" ]; then
  sed -i '' "s|^GEMINI_API_KEY=.*|GEMINI_API_KEY=${KEY}|" "$ENV_FILE"
  sed -i '' "s|^AI_PROVIDER=.*|AI_PROVIDER=gemini|" "$ENV_FILE"
  echo "✅ Gemini key saved"
else
  echo "Provider must be 'openai' or 'gemini'"
  exit 1
fi

echo ""
echo "Verifying..."
grep -E "^(AI_PROVIDER|OPENAI_API_KEY|GEMINI_API_KEY)=" "$ENV_FILE"
echo ""
echo "Now restart your backend:"
echo "  cd '/Users/amartyavikramsingh/Desktop/GEN Ai/ai-coo-system/backend'"
echo "  npm run dev"
