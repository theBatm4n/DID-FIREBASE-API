import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { BlockchainService } from './services/blockchain';
import { APIResponse, DIDResolution, ArtworkRegistration } from './types/did.types';

admin.initializeApp();
const blockchainService = new BlockchainService();

// Health check - GET
export const health = functions.https.onRequest(async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    
    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    if (req.method !== 'GET') {
        res.status(405).json({ error: 'Method Not Allowed. Use GET.' });
        return;
    }

    res.json({
        status: "healthy",
        timeStamp: new Date().toISOString(),
        service: 'ArtDID Registry API'
    });
});

// Resolve DID - GET
export const resolveDID = functions.https.onRequest(async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');

    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    if (req.method !== 'GET') {
        res.status(405).json({ error: 'Method Not Allowed. Use GET.' });
        return;
    }

    try {
        const did = req.query.did as string;

        if (!did) {
            res.status(400).json({ 
                success: false,
                error: 'DID parameter is required' 
            });
            return;
        }

        const resolution = await blockchainService.resolveDID(did);
        
        const response: APIResponse<DIDResolution> = {
            success: true,
            data: resolution
        };
        
        res.json(response);
    } catch (error) {
        const response: APIResponse<null> = {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
        };
        
        if (error instanceof Error && error.message.includes('not found')) {
            res.status(404).json(response);
        } else {
            res.status(500).json(response);
        }
    }
});

// Check DID exists - GET
export const checkDID = functions.https.onRequest(async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');

    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    if (req.method !== 'GET') {
        res.status(405).json({ error: 'Method Not Allowed. Use GET.' });
        return;
    }

    try {
        const did = req.query.did as string;

        if (!did) {
            res.status(400).json({ 
                success: false,
                error: 'DID parameter is required' 
            });
            return;
        }

        const exists = await blockchainService.checkDIDExists(did);
        
        const response: APIResponse<{ exists: boolean }> = {
            success: true,
            data: { exists }
        };
        
        res.json(response);
    } catch (error) {
        const response: APIResponse<null> = {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
        };
        res.status(500).json(response);
    }
});

// Register artwork - POST
export const registerArtwork = functions.https.onRequest(async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
        return;
    }

    try {
        const registration: ArtworkRegistration = req.body;

        if (!registration.cid) {
            res.status(400).json({ 
                success: false,
                error: 'CID is required' 
            });
            return;
        }

        const result = await blockchainService.registerArtwork(registration);
        
        const response: APIResponse<{ did: string; txHash: string }> = {
            success: true,
            data: result
        };
        
        res.json(response);
    } catch (error) {
        const response: APIResponse<null> = {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
        };
        res.status(500).json(response);
    }
});

// Generate DID preview - POST (since it involves processing input)
export const generateDID = functions.https.onRequest(async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
        return;
    }

    try {
        const { cid } = req.body;

        if (!cid) {
            res.status(400).json({ 
                success: false,
                error: 'CID is required' 
            });
            return;
        }

        const did = await blockchainService.generateDID(cid);
        
        const response: APIResponse<{ did: string; cid: string }> = {
            success: true,
            data: { did, cid }
        };
        
        res.json(response);
    } catch (error) {
        const response: APIResponse<null> = {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
        };
        res.status(500).json(response);
    }
});