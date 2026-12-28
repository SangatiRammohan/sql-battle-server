#!/usr/bin/env bash
# Reads every value under /sqlbattle/ in AWS Parameter Store into .env. The server needs an IAM role that can read that path.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
aws ssm get-parameters-by-path --region "${AWS_REGION:-ap-south-1}" --path /sqlbattle/ --with-decryption --output json \
  | python3 -c 'import json,sys
for p in json.load(sys.stdin)["Parameters"]: print(p["Name"].split("/")[-1] + "=" + chr(39) + p["Value"] + chr(39))' > .env.new
grep -q '^DATABASE_URL=' .env.new && grep -q '^JWT_SECRET=' .env.new && grep -q '^RUNNER_TOKEN=' .env.new || { echo "Some values are missing in Parameter Store"; rm -f .env.new; exit 1; }
mv .env.new .env && echo ".env updated"
