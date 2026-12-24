#!/bin/sh
# Test interni (senza rete): simulano l'app con un finto server. Uso: sh tests/ui/run.sh
cd "$(dirname "$0")"; [ -d node_modules/esbuild ] || npm install --silent --no-audit --no-fund
fail=0
for t in t1 t14 t22 t24 t26 t27 t28 t29 t31 t32 t34 t35 t36 t38 t39 t40 t41 t42 t43 t44 t45 t46 t47 t48 t49 t50 t51 t52 t53 t54 t55 t56 t57 t58 t59 t60 t61 t62 t63 t64 t65 t66 t67 t68 t69 t70 t71 t72 t73 t74 t75 t76 t77 t78 t79 t80 t81 t82 t83 t84 t85 t86 t87 t88 t89 t90 t91 t92 t93 t94 t95 t96 t97 t98 t99 t100 t101; do timeout 300 node $t.mjs > /tmp/out-$t.txt 2>&1 || { echo "FALLITO $t"; tail -5 /tmp/out-$t.txt; fail=1; }; grep -q "TypeError\|ReferenceError\|SyntaxError" /tmp/out-$t.txt && { echo "ERRORE in $t"; grep -m3 "Error" /tmp/out-$t.txt; fail=1; }; done
for r in emp fom manager; do timeout 250 node t30.mjs $r 1 2>&1 | tail -1 | tee /tmp/out-t30-$r.txt; grep -q " OK" /tmp/out-t30-$r.txt || fail=1; done
[ $fail = 0 ] && echo "TUTTI I TEST INTERNI OK" || { echo "CI SONO TEST FALLITI"; exit 1; }
