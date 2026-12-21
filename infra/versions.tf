terraform {
  required_version = ">= 1.9"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # Remote state (S3 with native locking) is added in milestone M6, together with
  # the GitHub Actions OIDC role. Until then this configuration creates nothing.
}
