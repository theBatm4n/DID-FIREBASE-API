import { ethers } from 'ethers';
import { config } from '../utils/config';
import { DIDResolution } from '../types/did.types';
import ArtDIDRegistryABI from './ABI.json';

export class BlockchainService {
    private provider: ethers.JsonRpcProvider;
    private contract: ethers.Contract;
    private wallet: ethers.Wallet;

    constructor() {

        if (!config.privateKey || config.privateKey.length !== 66) {
            throw new Error('Invalid private key configuration');
        }

        this.provider = new ethers.JsonRpcProvider(config.besuRpcUrl);
        this.wallet = new ethers.Wallet(config.privateKey, this.provider);
        this.contract = new ethers.Contract(
            config.contractAddress, //contract address
            ArtDIDRegistryABI.abi,
            this.wallet
        );
    }

    async registerArtwork(cid: string): Promise<{did: string; txHash: string}> {
    try{
        // Call contract and wait for transaction
        const tx = await this.contract.setRecord(cid);
        const receipt = await tx.wait();
        
        // Get the returned value
        const did = await this.contract.generateDID.staticCall(cid);
        console.log(`Artwork registered with DID: ${did}, Transaction Hash: ${receipt.transactionHash}`);
        return { did, txHash: receipt.transactionHash };
    }
    catch(error){
        throw new Error(`Blockchain transaction failed: ${error}`);
    }
}

    async resolveDID(did: string): Promise<DIDResolution>{
        try{
            console.log(`Trying to get record: ${did}`);
            const cid = await this.contract.getRecord(did);
            console.log(`Record found: ${cid}`);
            if(!cid || cid === ""){
                throw new Error("DID not found");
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
    try {
        const crypto = require('crypto');
        const hash = crypto.createHash('sha256').update(cid).digest('hex');
        const address = hash.slice(0, 40);
        return `did:art:enq:${address}`;
    } catch (error) {
        console.error('Error generating DID:', error);
        throw new Error(`Failed to generate DID: ${error}`);
    }
}
}