"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Subscription = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const enums_1 = require("../enums");
const tenant_entity_1 = require("./tenant.entity");
let Subscription = class Subscription {
    id;
    tenantId;
    tenant;
    plan;
    razorpayPlanId;
    razorpaySubscriptionId;
    razorpayCustomerId;
    status;
    interval;
    // Stored as paise (integer) — Razorpay's native unit.
    amount;
    currency;
    currentPeriodStart;
    currentPeriodEnd;
    cancelledAt;
    metadata;
    createdAt;
    updatedAt;
};
exports.Subscription = Subscription;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    (0, typeorm_1.Index)(),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "tenantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => tenant_entity_1.Tenant, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'tenantId' }),
    tslib_1.__metadata("design:type", tenant_entity_1.Tenant)
], Subscription.prototype, "tenant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.TenantPlan }),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "plan", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 120 }),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "razorpayPlanId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 120, nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Subscription.prototype, "razorpaySubscriptionId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 120, nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Subscription.prototype, "razorpayCustomerId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.SubscriptionStatus, default: enums_1.SubscriptionStatus.CREATED }),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "status", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.SubscriptionInterval, default: enums_1.SubscriptionInterval.MONTHLY }),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "interval", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'integer' }),
    tslib_1.__metadata("design:type", Number)
], Subscription.prototype, "amount", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 8, default: 'INR' }),
    tslib_1.__metadata("design:type", String)
], Subscription.prototype, "currency", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Subscription.prototype, "currentPeriodStart", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Subscription.prototype, "currentPeriodEnd", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Subscription.prototype, "cancelledAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', default: {} }),
    tslib_1.__metadata("design:type", Object)
], Subscription.prototype, "metadata", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Subscription.prototype, "createdAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Subscription.prototype, "updatedAt", void 0);
exports.Subscription = Subscription = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'subscriptions' }),
    (0, typeorm_1.Index)(['tenantId', 'status'])
], Subscription);
//# sourceMappingURL=subscription.entity.js.map