#!/bin/bash
# ============================================================
# PDFWorld Deployment Script
# ============================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if kubectl is installed
check_kubectl() {
    if ! command -v kubectl &> /dev/null; then
        log_error "kubectl is not installed"
        exit 1
    fi
}

# Check if kustomize is installed
check_kustomize() {
    if ! command -v kustomize &> /dev/null; then
        log_error "kustomize is not installed"
        exit 1
    fi
}

# Deploy to environment
deploy() {
    local environment=$1
    
    log_info "Deploying to ${environment}..."
    
    check_kubectl
    check_kustomize
    
    # Apply kustomize overlay
    kustomize build infrastructure/kubernetes/overlays/${environment} | kubectl apply -f -
    
    # Wait for deployments
    log_info "Waiting for deployments to be ready..."
    kubectl rollout status deployment/pdfworld-${environment}-api-v1 -n pdfworld-${environment} --timeout=300s
    kubectl rollout status deployment/pdfworld-${environment}-worker-v1 -n pdfworld-${environment} --timeout=300s
    kubectl rollout status deployment/pdfworld-${environment}-libreoffice-v1 -n pdfworld-${environment} --timeout=300s
    
    log_info "Deployment to ${environment} completed successfully!"
}

# Main
case "$1" in
    dev|development)
        deploy "dev"
        ;;
    staging)
        deploy "staging"
        ;;
    prod|production)
        deploy "production"
        ;;
    *)
        echo "Usage: $0 {dev|staging|prod}"
        exit 1
        ;;
esac
