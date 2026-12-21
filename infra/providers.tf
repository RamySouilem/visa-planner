provider "aws" {
  region = var.aws_region

  # Credentials come only from the environment: GitHub Actions OIDC in CI,
  # a local SSO profile for manual runs. Never from this repository.
  default_tags {
    tags = {
      Project   = "visa-planner"
      ManagedBy = "terraform"
      Env       = var.environment
    }
  }
}
