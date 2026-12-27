#!/bin/zsh
set -eu
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "${0:A:h}"
if [[ -d ../work/vertex-ai && -x ../work/ollama-bin/ollama ]]; then
 cd ../work/vertex-ai
fi
export OLLAMA_NO_CLOUD=1 OLLAMA_HOST=127.0.0.1:11434 OLLAMA_CONTEXT_LENGTH=4096
export NEXT_PUBLIC_LOCAL_OLLAMA=1 NEXT_PUBLIC_GEMINI_ONLY=0 NEXT_TELEMETRY_DISABLED=1 APP_URL=http://127.0.0.1:3184
if [[ -x ../ollama-bin/ollama ]]; then
 export OLLAMA_MODELS="${PWD:h}/ollama-models"
 ollamaBin="${PWD:h}/ollama-bin/ollama"
elif command -v ollama >/dev/null; then
 ollamaBin="$(command -v ollama)"
elif [[ -x /Applications/Ollama.app/Contents/Resources/ollama ]]; then
 ollamaBin=/Applications/Ollama.app/Contents/Resources/ollama
else
 echo 'Ollama o‘rnating: https://ollama.com/download/mac'; exit 1
fi
if ! command -v node >/dev/null; then echo 'Node.js 22.14+ kerak: https://nodejs.org';exit 1;fi
ollamaPid=''
webPid=''
function stop_vertex_services(){
 if [[ -n "$webPid" ]];then kill "$webPid" 2>/dev/null || true;fi
 if [[ -n "$ollamaPid" ]];then kill "$ollamaPid" 2>/dev/null || true;fi
}
trap stop_vertex_services EXIT
if ! curl -fsS --max-time 3 http://127.0.0.1:11434/api/version >/dev/null 2>&1; then
 "$ollamaBin" serve &
 ollamaPid=$!
 for n in {1..60};do
  if curl -fsS --max-time 2 http://127.0.0.1:11434/api/version >/dev/null 2>&1;then break;fi
  sleep 1
 done
fi
if ! "$ollamaBin" show qwen3.5:2b >/dev/null 2>&1;then "$ollamaBin" pull qwen3.5:2b;fi
if ! "$ollamaBin" show qwen3.5:4b-q4_K_M >/dev/null 2>&1;then "$ollamaBin" pull qwen3.5:4b-q4_K_M;fi
for model in llama3.2:1b qwen2.5-coder:1.5b;do
 if ! "$ollamaBin" show "$model" >/dev/null 2>&1;then "$ollamaBin" pull "$model" || echo "$model yuklanmadi";fi
done
if ! curl -fsS --max-time 3 "$APP_URL/api/account" 2>/dev/null | grep -q '"local":true';then
 [[ -x node_modules/.bin/next ]] || npm ci
 if [[ ! -f .next/BUILD_ID || ! -f .next/vertex-local ]];then
   npm run build
   touch .next/vertex-local
 fi
 ./node_modules/.bin/next start --hostname 127.0.0.1 --port 3184 &
 webPid=$!
 for n in {1..45};do
  if curl -fsS --max-time 2 "$APP_URL/api/account" 2>/dev/null | grep -q '"local":true';then break;fi
  sleep 1
 done
fi
if ! curl -fsS --max-time 3 "$APP_URL/api/account" | grep -q '"local":true';then echo '3184 portini tekshiring.';exit 1;fi
if [[ "${VERTEX_NO_OPEN:-0}" != 1 ]];then open "$APP_URL";fi
echo "VERTEX.AI • $APP_URL"
if [[ -n "$webPid" || -n "$ollamaPid" ]];then
 echo "Saytdan foydalanish vaqtida bu oynani yopmang. To‘xtatish uchun Ctrl+C bosing."
 wait
fi
