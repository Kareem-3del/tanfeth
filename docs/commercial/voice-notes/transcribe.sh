#!/bin/bash
# Transcribes voice1.opus and voice2.opus with OpenAI Whisper into transcript.txt
cd "$(dirname "$0")"
if [ -z "$OPENAI_API_KEY" ]; then read -s -p "OpenAI API key: " OPENAI_API_KEY; echo; fi
: > transcript.txt
for f in voice1.opus voice2.opus; do
  echo "=== $f ===" >> transcript.txt
  curl -sS https://api.openai.com/v1/audio/transcriptions \
    -H "Authorization: Bearer $OPENAI_API_KEY" \
    -F model=whisper-1 -F language=ar -F response_format=text \
    -F file=@"$f" >> transcript.txt
  echo >> transcript.txt
done
cat transcript.txt
