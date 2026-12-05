variable "region" { type = string; default = "centralindia" }
variable "environment" { type = string; default = "dev" }
variable "image_repository" { type = string }
variable "image_tag" { type = string; default = "latest" }
variable "database" { type = string; default = "kisanvaani" }
variable "secret_manager" { type = string; default = "key-vault" }
variable "domain_name" { type = string; default = "" }
variable "replica_count" { type = number; default = 1 }
