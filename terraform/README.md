# Terraform

This example provides a parameterized Azure resource-group scaffold. Extend `main.tf` with the managed container platform, PostgreSQL, Key Vault, DNS and container registry resources for the target subscription.

Assumptions:
- Managed containers run the KisanVaani image.
- Managed PostgreSQL provides a pgvector-compatible database.
- Azure Key Vault stores `SESSION_SECRET` and provider API keys.
- The supplied domain and replica count are deployment parameters.

Authenticate with Azure CLI or workload identity; do not place credentials in `.tf`, `.tfvars`, environment files or state.

```powershell
cd terraform
terraform init
terraform validate
terraform plan -var-file=terraform.tfvars.example
terraform apply -var-file=terraform.tfvars.example
```
