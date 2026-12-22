# Infrastructure

Terraform for the AWS deployment. This folder is a skeleton: it pins Terraform and the AWS
provider and creates no resources, so it costs nothing yet.

V1 runs locally, so nothing is deployed. A free-tier AWS deployment is planned for later. The
target then is 0 EUR a month, using only AWS always-free offers:

- An AWS Budgets alarm at 0.01 USD of actual spend (credits excluded), created first
- IAM role for GitHub Actions through OIDC, so the repository never holds AWS keys
- The API as a Lambda function (zip package, no VPC, function URL instead of API Gateway)
- PostgreSQL on Neon's free plan, outside AWS

Not used because they bill monthly: RDS, ElastiCache, ECS/Fargate, ECR, NAT gateways, load
balancers, public IPv4 addresses. `apply` would run only from a manually triggered workflow.

CI runs `terraform fmt -check` and `terraform validate` on every pull request.

```bash
terraform init -backend=false
terraform fmt -check -recursive
terraform validate
```
