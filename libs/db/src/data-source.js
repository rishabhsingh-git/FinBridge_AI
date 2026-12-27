"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppDataSource = exports.dataSourceOptions = void 0;
const tslib_1 = require("tslib");
require("reflect-metadata");
const typeorm_1 = require("typeorm");
const dotenv = tslib_1.__importStar(require("dotenv"));
const path = tslib_1.__importStar(require("path"));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
const entities_1 = require("./entities");
exports.dataSourceOptions = {
    type: 'postgres',
    host: process.env.POSTGRES_HOST ?? 'localhost',
    port: Number(process.env.POSTGRES_PORT ?? 5432),
    username: process.env.POSTGRES_USER ?? 'finbridge',
    password: process.env.POSTGRES_PASSWORD ?? 'finbridge_dev_pw',
    database: process.env.POSTGRES_DB ?? 'finbridge',
    synchronize: process.env.NODE_ENV !== 'production',
    logging: process.env.DB_LOGGING === 'true',
    entities: [
        entities_1.Tenant,
        entities_1.Company,
        entities_1.User,
        entities_1.PaymentHead,
        entities_1.Assignment,
        entities_1.Document,
        entities_1.Transaction,
        entities_1.MISReport,
        entities_1.AuditLog,
        entities_1.RefreshToken,
        entities_1.Subscription,
    ],
    migrations: [path.join(__dirname, 'migrations/*.{ts,js}')],
    migrationsTableName: 'typeorm_migrations',
};
exports.AppDataSource = new typeorm_1.DataSource(exports.dataSourceOptions);
//# sourceMappingURL=data-source.js.map