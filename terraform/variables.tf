variable "region" { type = string; default = "centralindia" }
variable "environment" { type = string; default = "dev" }
variable "image_repository" { type = string }
variable "image_tag" { type = string; default = "latest" }
variable "database" { type = string; default = "kisanvaani" }
variable "secret_manager" { type = string; default = "key-vault" }
variable "domain_name" { type = string; default = "" }
variable "replica_count" { type = number; default = 1 }
variable "subscription_id" { type = string; default = "" }
variable "postgres_admin_login" { type = string; default = "kisanvaani_admin" }
variable "postgres_admin_password" {
  type      = string
  sensitive = true
  default   = ""
}
variable "container_cpu" { type = number; default = 0.5 }
variable "container_memory" { type = string; default = "1Gi" }
