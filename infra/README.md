# Infrastructure

Terraform for the AWS deployment. This folder is a skeleton: it pins Terraform and the AWS
provider and creates no resources, so it costs nothing yet.

Planned in milestone M6 (each paid service is agreed before it is added):

- S3 remote state with native locking
- IAM role for GitHub Actions through OIDC, so the repository never holds AWS keys
- Container registry, the API and the watcher on ECS Fargate, PostgreSQL on RDS, Redis

CI runs `terraform fmt -check` and `terraform validate` on every pull request.

```bash
terraform init -backend=false
terraform fmt -check -recursive
terraform validate
```
