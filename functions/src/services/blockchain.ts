import { ethers } from 'ethers';
import { config } from '../utils/config';
import { ArtworkRegistration, DIDResolution } from '../types/did.types';
import ArtDIDRegistryABI from './ABI.json';

export class BlockchainService {
    private provider: ethers.JsonRpcProvider;
    private contract: ethers.Contract;
    private wallet: ethers.Wallet;

    constructor() {

        if (!config.privateKey || config.privateKey.length !== 66) {
            throw new Error('Invalid private key configuration');
        }

        this.provider = new ethers.JsonRpcProvider("http://localhost:8545");
        this.wallet = new ethers.Wallet(config.privateKey, this.provider);
        this.contract = new ethers.Contract(
            "0x42699A7612A82f1d9C36148af9C77354759b210b", //contract address
            ArtDIDRegistryABI.abi,
            this.wallet
        );
    }

    async registerArtwork(registration: ArtworkRegistration): Promise<{did: string; txHash: string}> {
        try{
            const tx = await this.contract.setRecord(registration.cid);
            const receipt = await tx.wait();
            const did = await this.generateDID(registration.cid);
            return { did, txHash: receipt.transactionHash };
        }
        catch(error){
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }

    async resolveDID(did: string): Promise<DIDResolution>{
        try{
            const cid = await this.contract.getRecord(did);

            if(!cid || cid === ""){
                throw new Error("DID not found on Record");
            }

            return{
                did,
                cid,
                serviceEndpoint: `ipfs://${cid}`,
                resolvedAt: new Date().toISOString(),
            };

        } catch(error){
            throw new Error(`Failed to resolve DID: ${error instanceof Error? error.message : "Unknown error"}`);
        }
    }

    async checkDIDExists(did: string): Promise<boolean>{
        try{
            return await this.contract.hasRecord(did);
        } catch(error){
            throw new Error(`Failed to check DID: ${error instanceof Error? error.message : "Unknown error"}`);
        }
    }

    async generateDID(cid: string): Promise<string> {
        const hash = ethers.keccak256(ethers.toUtf8Bytes(cid));
        return hash.slice(2); // Remove '0x' prefix
    }
}