"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Assignment = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const tenant_entity_1 = require("./tenant.entity");
const user_entity_1 = require("./user.entity");
const company_entity_1 = require("./company.entity");
let Assignment = class Assignment {
    id;
    tenantId;
    tenant;
    accountantId;
    accountant;
    companyId;
    company;
    isPrimary;
    createdAt;
};
exports.Assignment = Assignment;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], Assignment.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Assignment.prototype, "tenantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => tenant_entity_1.Tenant, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'tenantId' }),
    tslib_1.__metadata("design:type", tenant_entity_1.Tenant)
], Assignment.prototype, "tenant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Assignment.prototype, "accountantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'accountantId' }),
    tslib_1.__metadata("design:type", user_entity_1.User)
], Assignment.prototype, "accountant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Assignment.prototype, "companyId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => company_entity_1.Company, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'companyId' }),
    tslib_1.__metadata("design:type", company_entity_1.Company)
], Assignment.prototype, "company", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: true }),
    tslib_1.__metadata("design:type", Boolean)
], Assignment.prototype, "isPrimary", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Assignment.prototype, "createdAt", void 0);
exports.Assignment = Assignment = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'assignments' }),
    (0, typeorm_1.Index)(['accountantId', 'companyId'], { unique: true })
], Assignment);
//# sourceMappingURL=assignment.entity.js.map