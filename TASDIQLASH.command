#!/bin/zsh
set -eu
umask 077
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "${0:A:h}"
if [[ -f ../work/vertex-ai/lib/transfers.ts ]];then cd ../work/vertex-ai;fi
if [[ ! -O . || ( -d .vertex-private && ! -O .vertex-private ) ]];then echo "Faqat sayt egasiga ruxsat berilgan.";exit 1;fi
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --disable-warning=ExperimentalWarning --experimental-strip-types --input-type=module -e '
import {ledger} from "./lib/transfers.ts"
const db=ledger()
try{console.log("\nVERTEX.AI  /  Admin panel\n\nBir martalik kod  •  "+db.issue()+"\n\nKod 5 daqiqa amal qiladi. Uni hech kimga bermang.\nSaytda Admin panel tugmasini bosing.\n")}finally{db.close()}
'
if [[ -t 0 ]];then read -r "?Oynani yopish uchun Enter bosing.";clear;fi
