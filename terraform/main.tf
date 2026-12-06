resource "azurerm_resource_group" "app" {
  name     = "rg-kisanvaani-${var.environment}"
  location = var.region
}

resource "azurerm_log_analytics_workspace" "app" {
  name                = "law-kisanvaani-${var.environment}"
  location            = azurerm_resource_group.app.location
  resource_group_name = azurerm_resource_group.app.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
}

resource "azurerm_container_app_environment" "app" {
  name                       = "cae-kisanvaani-${var.environment}"
  location                   = azurerm_resource_group.app.location
  resource_group_name        = azurerm_resource_group.app.name
  log_analytics_workspace_id = azurerm_log_analytics_workspace.app.id
}

resource "azurerm_postgresql_flexible_server" "app" {
  name                          = "psql-kisanvaani-${var.environment}"
  resource_group_name           = azurerm_resource_group.app.name
  location                      = azurerm_resource_group.app.location
  administrator_login           = var.postgres_admin_login
  administrator_password        = var.postgres_admin_password
  sku_name                      = "B_Standard_B1ms"
  storage_mb                    = 32768
  version                       = "16"
  zone                          = "1"
  public_network_access_enabled = true
}

resource "azurerm_postgresql_flexible_server_database" "app" {
  name      = var.database
  server_id = azurerm_postgresql_flexible_server.app.id
  charset   = "UTF8"
  collation = "en_US.utf8"
}

resource "azurerm_postgresql_flexible_server_firewall_rule" "azure" {
  name             = "allow-azure-services"
  server_id        = azurerm_postgresql_flexible_server.app.id
  start_ip_address = "0.0.0.0"
  end_ip_address   = "0.0.0.0"
}

resource "azurerm_container_app" "api" {
  name                         = "ca-kisanvaani-api-${var.environment}"
  container_app_environment_id = azurerm_container_app_environment.app.id
  resource_group_name          = azurerm_resource_group.app.name
  revision_mode                = "Single"

  secret {
    name  = "database-url"
    value = "postgresql://${var.postgres_admin_login}:${urlencode(var.postgres_admin_password)}@${azurerm_postgresql_flexible_server.app.fqdn}:5432/${var.database}?sslmode=require"
  }

  secret {
    name  = "session-secret"
    value = var.session_secret
  }

  template {
    min_replicas = var.replica_count
    max_replicas = var.replica_count

    container {
      name   = "api"
      image  = "${var.api_image_repository}:${var.image_tag}"
      cpu    = var.container_cpu
      memory = var.container_memory

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "PORT"
        value = "4000"
      }
      env {
        name  = "KISANVAANI_DATA_DIR"
        value = "/app/data"
      }
      env {
        name        = "DATABASE_URL"
        secret_name = "database-url"
      }
      env {
        name        = "PGVECTOR_URL"
        secret_name = "database-url"
      }
      env {
        name        = "SESSION_SECRET"
        secret_name = "session-secret"
      }
    }
  }

  ingress {
    external_enabled = false
    target_port      = 4000
    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  depends_on = [azurerm_postgresql_flexible_server_database.app]
}

resource "azurerm_container_app" "app" {
  name                         = "ca-kisanvaani-${var.environment}"
  container_app_environment_id = azurerm_container_app_environment.app.id
  resource_group_name          = azurerm_resource_group.app.name
  revision_mode                = "Single"

  secret {
    name  = "session-secret"
    value = var.session_secret
  }

  secret {
    name  = "demo-password"
    value = var.demo_password
  }

  template {
    min_replicas = var.replica_count
    max_replicas = var.replica_count

    container {
      name   = "kisanvaani"
      image  = "${var.image_repository}:${var.image_tag}"
      cpu    = var.container_cpu
      memory = var.container_memory

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "KISANVAANI_REFERENCE_DATE"
        value = "2026-12-01"
      }
      env {
        name  = "KISANVAANI_API_URL"
        value = "https://${azurerm_container_app.api.ingress[0].fqdn}"
      }
      env {
        name        = "SESSION_SECRET"
        secret_name = "session-secret"
      }
      env {
        name        = "DEMO_PASSWORD"
        secret_name = "demo-password"
      }
    }
  }

  ingress {
    external_enabled = true
    target_port      = 3000
    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }
}
