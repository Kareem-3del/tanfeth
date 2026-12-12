#!/bin/zsh
# One full round: smart fill the five test tenders on staging, then compare each with Etimad.  usage: round.sh <name>
S=/private/tmp/claude-501/-Users-kareem-adel-zayed-tanfeth/e4b66b4e-7210-4e66-ad25-f631c7fa5efa/scratchpad/cycle
R=$S/$1
REFS=(261139005967 261139006109 261139006550 261139006567 261139006593)
cd $S && node run.mjs $R $REFS > $R.log 2>&1
cd ~/tanfeth/booklet-lab && for r in $REFS; do uv run python $S/compare.py $R $r 2>&1 | tail -1; done
grep -c "smart fill" $R.log; grep "smart fill\|ERR\|FAILED" $R.log
