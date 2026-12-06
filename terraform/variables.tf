variable "region" {
  type    = string
  default = "centralindia"
}

variable "environment" {
  type    = string
  default = "dev"
}

variable "image_repository" {
  type = string
}

variable "api_image_repository" {
  type = string
}

variable "image_tag" {
  type    = string
  default = "latest"
}

variable "database" {
  type    = string
  default = "kisanvaani"
}

variable "secret_manager" {
  type    = string
  default = "key-vault"
}

variable "domain_name" {
  type    = string
  default = ""
}

variable "replica_count" {
  type    = number
  default = 1
}

variable "subscription_id" {
  type    = string
  default = ""
}

variable "postgres_admin_login" {
  type    = string
  default = "kisanvaani_admin"
}

variable "postgres_admin_password" {
  type      = string
  sensitive = true

  validation {
    condition     = length(var.postgres_admin_password) >= 16
    error_message = "Set a PostgreSQL administrator password of at least 16 characters."
  }
}

variable "session_secret" {
  type      = string
  sensitive = true

  validation {
    condition     = length(var.session_secret) >= 32
    error_message = "Set SESSION_SECRET to at least 32 characters."
  }

  variable "demo_password" {
    type      = string
    sensitive = true

    validation {
      condition     = length(var.demo_password) >= 12
      error_message = "Set DEMO_PASSWORD to at least 12 characters."
    }
  }
}

variable "container_cpu" {
  type    = number
  default = 0.5
}

variable "container_memory" {
  type    = string
  default = "1Gi"
}
