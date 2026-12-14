# Deploying ontum-website (manual runbook)

Nothing here has been run. Every step that touches AWS, DNS or the live site is the user's. Region `ap-south-1` throughout. Replace `<...>` values.

## 0. What ships

Static `dist/` on Amplify Hosting (`amplify.yml`), headers and CSP from `customHttp.yml`, 301s from `amplify/rules.json`, and one contact Lambda (`contact/index.mjs`) behind a Function URL. Env vars are listed in `.env.example`.

Local check before any deploy: `pnpm --dir ontum-ui test && pnpm build && pnpm test && pnpm gate`.

## 1. AWS setup (one time)

```sh
export AWS_REGION=ap-south-1 B=ontum-website-inquiries-<suffix> FN=ontum-contact ROLE=ontum-contact-role
# private bucket, public access blocked
aws s3api create-bucket --bucket $B --create-bucket-configuration LocationConstraint=$AWS_REGION
aws s3api put-public-access-block --bucket $B --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-lifecycle-configuration --bucket $B --lifecycle-configuration '{"Rules":[
 {"ID":"inquiries-730d","Status":"Enabled","Filter":{"Prefix":"inquiries/"},"Expiration":{"Days":730}},
 {"ID":"spam-30d","Status":"Enabled","Filter":{"Prefix":"spam/"},"Expiration":{"Days":30}}]}'
# role: PutObject on the bucket and SendEmail on the ontum.co identity only
aws iam create-role --role-name $ROLE --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws iam attach-role-policy --role-name $ROLE --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
aws iam put-role-policy --role-name $ROLE --policy-name contact --policy-document '{"Version":"2012-10-17","Statement":[
 {"Effect":"Allow","Action":"s3:PutObject","Resource":"arn:aws:s3:::'$B'/*"},
 {"Effect":"Allow","Action":"ses:SendEmail","Resource":"arn:aws:ses:'$AWS_REGION':<account-id>:identity/ontum.co"}]}'
# function (zip of contact/index.mjs), then Function URL and reserved concurrency 2
(cd contact && zip -j /tmp/contact.zip index.mjs)
aws lambda create-function --function-name $FN --runtime nodejs22.x --handler index.handler --role arn:aws:iam::<account-id>:role/$ROLE --zip-file fileb:///tmp/contact.zip \
  --environment "Variables={BUCKET=$B,MAIL_FROM=no-reply@ontum.co,MAIL_TO=info@ontum.co,ALLOWED_ORIGINS=https://www.ontum.co,<staging-origin>}"
aws lambda create-function-url-config --function-name $FN --auth-type NONE
aws lambda add-permission --function-name $FN --statement-id url --action lambda:InvokeFunctionUrl --principal '*' --function-url-auth-type NONE
aws lambda put-function-concurrency --function-name $FN --reserved-concurrent-executions 2
```

SES: the `ontum.co` identity needs DKIM and SPF verified (see `labs/localbox/dashboard/DEPLOY.md`, SES checklist). Check `aws s3api get-bucket-lifecycle-configuration --bucket $B` shows 730 and 30 days.

Later updates to the function: `pnpm contact:deploy` (needs `CONTACT_FUNCTION`).

### Pin the CSP form-action to the Function URL

`customHttp.yml` ships the placeholder origin `https://pin-me.lambda-url.ap-south-1.on.aws` (no wildcard) because the URL is unknown until the function exists, so the form is blocked until you pin it. Do this BEFORE the first Amplify deploy, right after `aws lambda get-function-url-config --function-name $FN` returns it:

1. Replace `pin-me.lambda-url.ap-south-1.on.aws` in `form-action` in `customHttp.yml` with the exact origin (`https://<id>.lambda-url.ap-south-1.on.aws`).
2. `deploy.test.mjs` accepts any one exact `https://<id>.lambda-url.ap-south-1.on.aws` origin and rejects a wildcard, so no test edit is needed.
3. `pnpm test`, commit, deploy.

### CloudWatch alarm on lost inquiries

The handler logs only the error name, on the lines `s3 failed` and `ses failed`.

```sh
aws logs put-metric-filter --log-group-name /aws/lambda/$FN --filter-name contact-failed --filter-pattern '?"s3 failed" ?"ses failed"' \
  --metric-transformations metricName=ContactFailed,metricNamespace=OntumWebsite,metricValue=1
aws cloudwatch put-metric-alarm --alarm-name ontum-contact-failed --namespace OntumWebsite --metric-name ContactFailed --statistic Sum \
  --period 300 --evaluation-periods 1 --threshold 1 --comparison-operator GreaterThanOrEqualToThreshold --treat-missing-data notBreaching \
  --alarm-actions <sns-topic-arn>
```

## 2. Amplify

1. Create the app from the repo (build spec `amplify.yml`). Connect `master` (production) and `development` (staging).
2. Branch env vars (see `.env.example`):
   - both branches: `PUBLIC_CONTACT_URL=<Function URL>`
   - master only: `PUBLIC_PLAUSIBLE_DOMAIN=www.ontum.co`
   - development only: `PUBLIC_NOINDEX=1`
3. Staging: turn on branch access control (basic auth).
4. Apply the 301 map: `AMPLIFY_APP_ID=<id> pnpm rules:apply`. This replaces all custom rules with `amplify/rules.json`; the 404 rule is last.
5. Plausible: the user adds `www.ontum.co` as a site in the instance at `analytics.stage.ontum.co`.

### Staging checks (curl)

```sh
S=https://development.<appid>.amplifyapp.com   # add -u user:pass
for p in $(node -e 'for (const r of require("./amplify/rules.json")) if (r.status==="301") console.log(r.source)'); do curl -sI -u $AUTH $S$p | grep -iE "^(HTTP|location)"; done
curl -sI -u $AUTH $S/kul | head -1            # 200, no redirect
curl -sI -u $AUTH $S/definitely-not-a-page | head -1   # 404 with the branded page
curl -sI -u $AUTH $S/products-kul/ | head -3  # trailing slash: must also 301 to /kul. If it 404s, add "/products-kul/" rules (one per old URL) to amplify/rules.json
curl -sI -u $AUTH $S/404.html | head -1       # 200: the 404 rule applies only when no file matches
curl -sI -u $AUTH $S/ | grep -iE "content-security|strict-transport|x-content-type|referrer"
curl -s  -u $AUTH $S/robots.txt               # Disallow: /  (staging)
```

Contact, live: submit the form on staging. It must reach `info@ontum.co` with the sender as Reply-To, and `aws s3 ls s3://$B/inquiries/ --recursive` shows the object. Read one with `aws s3 cp s3://$B/inquiries/<key> -`. 20 parallel honeypot-filled POSTs should return some 429s and send no mail.

AWS hygiene: bucket public access block on; role allows only `s3:PutObject` on the bucket and `ses:SendEmail` on the identity; no secret in the repo or the Amplify build log.

Analytics: the `master` build has exactly one third-party `<script src>`, Plausible with `data-domain="www.ontum.co"`; staging has none; `curl -I https://analytics.stage.ontum.co/js/script.js` returns 200.

## 3. Cutover (P5) and rollback

1. T minus 48 h:
   - Export the full `ontum.co` zone and save it. MX, SES DKIM/SPF and `*.stage` records stay untouched throughout.
   - In Amplify add `www.ontum.co`, `ontum.co`, `ontumeducation.com` and `www.ontumeducation.com` as manually managed domains (external DNS). Add only the ACM validation CNAMEs Amplify shows. Wait for the certificate.
   - Add the Search Console and Bing TXT records.
   - Record the current `@` and `www` values (rollback values) and lower their TTL to 300.
   - Confirm the registrar supports an apex ALIAS/ANAME. If not, move DNS to Route 53 first.
2. T0: point `www` (CNAME) and `@` (ALIAS/ANAME) at the Amplify targets, and `ontumeducation.com` likewise. Confirm the apex redirect is 301, not 302.
3. Smoke: all rules return 301 to `https://www.ontum.co/...`; `http://` and the apex return 301 to the canonical HTTPS URL (chains at most 2 hops, 3 for `http://` + apex + old path); a live contact submission arrives; Plausible shows the check's pageviews; `lrs.kul.stage.ontum.co`, `alaya.stage.ontum.co` and `analytics.stage.ontum.co` still resolve. Submit the sitemap in Search Console and Bing.
4. Rollback: restore the saved `@` and `www` values at the registrar. Wix stays connected for 30 days, and with TTL 300 the switch back takes minutes. The Amplify domains can stay configured.
5. T plus 30 days: raise the TTL. Search Console "Pages" should show no 404s from old URLs. Then the user decides on cancelling Wix.
