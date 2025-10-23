"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BlockchainService = void 0;
const ethers_1 = require("ethers");
const config_1 = require("../utils/config");
const ABI_json_1 = __importDefault(require("./ABI.json"));
class BlockchainService {
    constructor() {
        this.provider = new ethers_1.ethers.JsonRpcProvider(config_1.config.besuRpcUrl);
        this.wallet = new ethers_1.ethers.Wallet(config_1.config.privateKey || "", this.provider);
        this.contract = new ethers_1.ethers.Contract(config_1.config.contractAddress || "", ABI_json_1.default.abi, this.wallet);
    }
    registerArtwork(registration) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const tx = yield this.contract.setRecord(registration.cid);
                const receipt = yield tx.wait();
                const did = yield this.generateDID(registration.cid);
                return { did, txHash: receipt.transactionHash };
            }
            catch (error) {
                throw new Error(`Blockchain transaction failed: ${error}`);
            }
        });
    }
    resolveDID(did) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const cid = yield this.contract.getRecord(did);
                if (!cid || cid === "") {
                    throw new Error("DID not found on Record");
                }
                return {
                    did,
                    cid,
                    serviceEndpoint: `ipfs://${cid}`,
                    resolvedAt: new Date().toISOString(),
                };
            }
            catch (error) {
                throw new Error(`Failed to resolve DID: ${error instanceof Error ? error.message : "Unknown error"}`);
            }
        });
    }
    checkDIDExists(did) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                return yield this.contract.recordExists(did);
            }
            catch (error) {
                throw new Error(`Failed to check DID: ${error instanceof Error ? error.message : "Unknown error"}`);
            }
        });
    }
    generateDID(cid) {
        return __awaiter(this, void 0, void 0, function* () {
            const hash = ethers_1.ethers.keccak256(ethers_1.ethers.toUtf8Bytes(cid));
            return hash.slice(2); // Remove '0x' prefix
        });
    }
}
exports.BlockchainService = BlockchainService;
