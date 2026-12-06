# Terraform

This example provisions an Azure resource group, Log Analytics, Container Apps environment and application, PostgreSQL Flexible Server, database, and Azure ingress. Extend it for Key Vault secret references and a private network if required.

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
