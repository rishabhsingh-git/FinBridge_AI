"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dataSourceOptions = exports.AppDataSource = void 0;
const tslib_1 = require("tslib");
require("reflect-metadata");
tslib_1.__exportStar(require("./enums"), exports);
tslib_1.__exportStar(require("./entities"), exports);
var data_source_1 = require("./data-source");
Object.defineProperty(exports, "AppDataSource", { enumerable: true, get: function () { return data_source_1.AppDataSource; } });
Object.defineProperty(exports, "dataSourceOptions", { enumerable: true, get: function () { return data_source_1.dataSourceOptions; } });
//# sourceMappingURL=index.js.map