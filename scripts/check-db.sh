#!/usr/bin/env bash
# NEXORA database check. Run in the Codespace terminal while `./pocketbase serve` is running.
#
#   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='your-password' bash scripts/check-db.sh
#
# Checks: (1) expected collections exist, (2) an unbalanced journal entry cannot be posted,
# (3) a balanced entry can be posted. Creates one test company named TEST-<timestamp>.

set -u
BASE="${BASE:-http://127.0.0.1:8090}"
: "${ADMIN_EMAIL:?Set ADMIN_EMAIL}"
: "${ADMIN_PASSWORD:?Set ADMIN_PASSWORD}"
TS="$(date +%s)"
PASS=0
FAIL=0

ok()   { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad()  { echo "  FAIL: $1"; FAIL=$((FAIL+1)); }

req() { # method path [json] -> sets BODY and CODE
  local method="$1" path="$2" data="${3:-}"
  # Record endpoints need /records: /api/collections/<name>/records
  if [[ "$path" =~ ^/api/collections/[a-z_]+$ ]]; then path="$path/records"; fi
  local args=(-s -o /tmp/nexora_body -w "%{http_code}" -X "$method" "$BASE$path" -H "Content-Type: application/json")
  [ -n "${TOKEN:-}" ] && args+=(-H "Authorization: $TOKEN")
  [ -n "$data" ] && args+=(--data "$data")
  CODE="$(curl "${args[@]}")"
  BODY="$(cat /tmp/nexora_body)"
}

echo "1) Logging in as superuser"
req POST /api/collections/_superusers/auth-with-password "{\"identity\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}"
if [ "$CODE" != "200" ]; then
  bad "login failed (HTTP $CODE). Check the email and password, and that the server is running."
  echo "$BODY"; exit 1
fi
TOKEN="$(echo "$BODY" | jq -r '.token')"
ok "logged in"

echo "2) Checking collections"
EXPECTED="companies branches memberships currencies fiscal_periods accounts tax_rates journal_entries journal_lines customers vendors bank_accounts payments bank_transactions products warehouses sales_invoices sales_invoice_lines purchase_bills purchase_bill_lines inventory_movements employees payroll_runs payslips fixed_assets budgets documents audit_logs"
req GET "/api/collections?perPage=500"
NAMES="$(echo "$BODY" | jq -r '.items[].name')"
MISSING=""
for c in $EXPECTED; do echo "$NAMES" | grep -qx "$c" || MISSING="$MISSING $c"; done
if [ -z "$MISSING" ]; then ok "all 28 collections exist"; else bad "missing:$MISSING"; fi

echo "3) Creating test data (company TEST-$TS)"
req POST /api/collections/companies "{\"name\":\"Test $TS\",\"code\":\"TEST-$TS\",\"base_currency\":\"USD\"}"
[ "$CODE" = "200" ] || { bad "create company (HTTP $CODE): $BODY"; exit 1; }
COMPANY="$(echo "$BODY" | jq -r '.id')"

req POST /api/collections/accounts "{\"company\":\"$COMPANY\",\"code\":\"1000-$TS\",\"name\":\"Cash\",\"type\":\"asset\",\"normal_balance\":\"debit\"}"
[ "$CODE" = "200" ] || { bad "create account 1 (HTTP $CODE): $BODY"; exit 1; }
ACC1="$(echo "$BODY" | jq -r '.id')"
req POST /api/collections/accounts "{\"company\":\"$COMPANY\",\"code\":\"4000-$TS\",\"name\":\"Sales\",\"type\":\"revenue\",\"normal_balance\":\"credit\"}"
[ "$CODE" = "200" ] || { bad "create account 2 (HTTP $CODE): $BODY"; exit 1; }
ACC2="$(echo "$BODY" | jq -r '.id')"

req POST /api/collections/journal_entries "{\"company\":\"$COMPANY\",\"number\":\"JE-$TS\",\"entry_date\":\"2026-12-24\",\"status\":\"draft\"}"
[ "$CODE" = "200" ] || { bad "create draft entry (HTTP $CODE): $BODY"; exit 1; }
ENTRY="$(echo "$BODY" | jq -r '.id')"
ok "created draft entry"

req POST /api/collections/journal_lines "{\"company\":\"$COMPANY\",\"entry\":\"$ENTRY\",\"account\":\"$ACC1\",\"debit_minor\":1000,\"credit_minor\":0}"
[ "$CODE" = "200" ] || { bad "create line 1 (HTTP $CODE): $BODY"; exit 1; }
LINE1="$(echo "$BODY" | jq -r '.id')"
req POST /api/collections/journal_lines "{\"company\":\"$COMPANY\",\"entry\":\"$ENTRY\",\"account\":\"$ACC2\",\"debit_minor\":0,\"credit_minor\":500}"
[ "$CODE" = "200" ] || { bad "create line 2 (HTTP $CODE): $BODY"; exit 1; }
LINE2="$(echo "$BODY" | jq -r '.id')"

echo "4) Posting an UNBALANCED entry (1000 debit vs 500 credit) — should be refused"
req PATCH "/api/collections/journal_entries/records/$ENTRY" '{"status":"posted"}'
if [ "$CODE" = "400" ] && echo "$BODY" | grep -qi "unbalanced"; then
  ok "refused as unbalanced (HTTP 400)"
else
  bad "expected HTTP 400 'unbalanced', got HTTP $CODE: $BODY"
fi

echo "5) Fixing the lines and posting a BALANCED entry — should succeed"
req PATCH "/api/collections/journal_lines/records/$LINE2" '{"credit_minor":1000}'
[ "$CODE" = "200" ] || bad "update line 2 (HTTP $CODE): $BODY"
req PATCH "/api/collections/journal_entries/records/$ENTRY" '{"status":"posted"}'
if [ "$CODE" = "200" ] && [ "$(echo "$BODY" | jq -r '.status')" = "posted" ]; then
  ok "balanced entry posted"
else
  bad "expected posted, got HTTP $CODE: $BODY"
fi

echo
echo "Result: $PASS passed, $FAIL failed. Test company: TEST-$TS (left in the database)."
[ "$FAIL" -eq 0 ]
