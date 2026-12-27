"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionInterval = exports.SubscriptionStatus = exports.AuditAction = exports.MISReportStatus = exports.TransactionStatus = exports.DocumentStatus = exports.DocumentType = exports.CompanyStatus = exports.TenantPlan = exports.TenantStatus = exports.UserStatus = exports.UserRole = void 0;
var UserRole;
(function (UserRole) {
    UserRole["PLATFORM_ADMIN"] = "PLATFORM_ADMIN";
    UserRole["FIRM_ADMIN"] = "FIRM_ADMIN";
    UserRole["ACCOUNTANT"] = "ACCOUNTANT";
    UserRole["COMPANY_ADMIN"] = "COMPANY_ADMIN";
    UserRole["COMPANY_USER"] = "COMPANY_USER";
})(UserRole || (exports.UserRole = UserRole = {}));
var UserStatus;
(function (UserStatus) {
    UserStatus["ACTIVE"] = "ACTIVE";
    UserStatus["INVITED"] = "INVITED";
    UserStatus["SUSPENDED"] = "SUSPENDED";
})(UserStatus || (exports.UserStatus = UserStatus = {}));
var TenantStatus;
(function (TenantStatus) {
    TenantStatus["ACTIVE"] = "ACTIVE";
    TenantStatus["TRIAL"] = "TRIAL";
    TenantStatus["SUSPENDED"] = "SUSPENDED";
    TenantStatus["CHURNED"] = "CHURNED";
})(TenantStatus || (exports.TenantStatus = TenantStatus = {}));
var TenantPlan;
(function (TenantPlan) {
    TenantPlan["STARTER"] = "STARTER";
    TenantPlan["GROWTH"] = "GROWTH";
    TenantPlan["ENTERPRISE"] = "ENTERPRISE";
})(TenantPlan || (exports.TenantPlan = TenantPlan = {}));
var CompanyStatus;
(function (CompanyStatus) {
    CompanyStatus["ACTIVE"] = "ACTIVE";
    CompanyStatus["ONBOARDING"] = "ONBOARDING";
    CompanyStatus["ARCHIVED"] = "ARCHIVED";
})(CompanyStatus || (exports.CompanyStatus = CompanyStatus = {}));
var DocumentType;
(function (DocumentType) {
    DocumentType["INVOICE"] = "INVOICE";
    DocumentType["BANK_STATEMENT"] = "BANK_STATEMENT";
    DocumentType["SALARY_REGISTER"] = "SALARY_REGISTER";
    DocumentType["RECEIPT"] = "RECEIPT";
    DocumentType["MIS_REPORT"] = "MIS_REPORT";
    DocumentType["OTHER"] = "OTHER";
})(DocumentType || (exports.DocumentType = DocumentType = {}));
var DocumentStatus;
(function (DocumentStatus) {
    DocumentStatus["UPLOADED"] = "UPLOADED";
    DocumentStatus["PROCESSING"] = "PROCESSING";
    DocumentStatus["EXTRACTED"] = "EXTRACTED";
    DocumentStatus["UNDER_REVIEW"] = "UNDER_REVIEW";
    DocumentStatus["APPROVED"] = "APPROVED";
    DocumentStatus["REJECTED"] = "REJECTED";
    DocumentStatus["FAILED"] = "FAILED";
})(DocumentStatus || (exports.DocumentStatus = DocumentStatus = {}));
var TransactionStatus;
(function (TransactionStatus) {
    TransactionStatus["PENDING"] = "PENDING";
    TransactionStatus["UNDER_REVIEW"] = "UNDER_REVIEW";
    TransactionStatus["APPROVED"] = "APPROVED";
    TransactionStatus["REJECTED"] = "REJECTED";
    TransactionStatus["NEEDS_INFO"] = "NEEDS_INFO";
})(TransactionStatus || (exports.TransactionStatus = TransactionStatus = {}));
var MISReportStatus;
(function (MISReportStatus) {
    MISReportStatus["DRAFT"] = "DRAFT";
    MISReportStatus["PUBLISHED"] = "PUBLISHED";
    MISReportStatus["ARCHIVED"] = "ARCHIVED";
})(MISReportStatus || (exports.MISReportStatus = MISReportStatus = {}));
var AuditAction;
(function (AuditAction) {
    AuditAction["CREATE"] = "CREATE";
    AuditAction["UPDATE"] = "UPDATE";
    AuditAction["DELETE"] = "DELETE";
    AuditAction["LOGIN"] = "LOGIN";
    AuditAction["LOGOUT"] = "LOGOUT";
    AuditAction["UPLOAD"] = "UPLOAD";
    AuditAction["EXTRACT"] = "EXTRACT";
    AuditAction["APPROVE"] = "APPROVE";
    AuditAction["REJECT"] = "REJECT";
    AuditAction["PUBLISH"] = "PUBLISH";
    AuditAction["SUBSCRIBE"] = "SUBSCRIBE";
    AuditAction["CANCEL"] = "CANCEL";
})(AuditAction || (exports.AuditAction = AuditAction = {}));
var SubscriptionStatus;
(function (SubscriptionStatus) {
    SubscriptionStatus["CREATED"] = "CREATED";
    SubscriptionStatus["PENDING"] = "PENDING";
    SubscriptionStatus["ACTIVE"] = "ACTIVE";
    SubscriptionStatus["PAUSED"] = "PAUSED";
    SubscriptionStatus["HALTED"] = "HALTED";
    SubscriptionStatus["CANCELLED"] = "CANCELLED";
    SubscriptionStatus["COMPLETED"] = "COMPLETED";
    SubscriptionStatus["EXPIRED"] = "EXPIRED";
})(SubscriptionStatus || (exports.SubscriptionStatus = SubscriptionStatus = {}));
var SubscriptionInterval;
(function (SubscriptionInterval) {
    SubscriptionInterval["MONTHLY"] = "MONTHLY";
    SubscriptionInterval["YEARLY"] = "YEARLY";
})(SubscriptionInterval || (exports.SubscriptionInterval = SubscriptionInterval = {}));
//# sourceMappingURL=enums.js.map