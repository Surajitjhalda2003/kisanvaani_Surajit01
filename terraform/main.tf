resource "azurerm_resource_group" "app" {
  name     = "rg-kisanvaani-${var.environment}"
  location = var.region
}
