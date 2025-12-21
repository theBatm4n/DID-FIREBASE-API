import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { BlockchainService } from './services/blockchain';
import { APIResponse, ArtworkRegistration } from './types/did.types';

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
        let did = req.query.did as string;
        if (!did) {
            res.status(400).json({ 
                success: false,
                error: 'DID parameter is required' 
            });
            return;
        }
        // Parse the DID
        const parts = did.split(':');
        if (parts.length < 4 || parts[0] !== 'did' || parts[1] !== 'art') {
            res.status(400).json({ 
                success: false,
                error: 'Invalid DID format. Expected: did:art:blockchain:address' 
            });
            return;
        }

        //const blockchain = parts[2];
        const address = parts[3];
        
        const blockchainData = await blockchainService.resolveDID(address);
        const cid = blockchainData.cid;
        
        let ipfsMetadata = null;
        let ipfsError = null;
        
        try {
            ipfsMetadata = await fetchFromIPFS(cid);
        } catch (error) {
            console.error('IPFS fetch error:', error);
            ipfsError = error instanceof Error ? error.message : 'IPFS fetch failed';
        }
        
        // Return in the format expected by W3C specification
        const response = {
            responseCode: 0,
            id: did,
            blockchainData: blockchainData,
            ipfsMetadata: ipfsMetadata,
            ipfsError: ipfsError
        };
        
        res.json(response);
    } catch (error) {
        console.error('Error resolving DID:', error);
        const response = {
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

async function fetchFromIPFS(cid: string): Promise<any> {
    try {
        // Using public IPFS gateway
        const gatewayUrl = `https://ipfs.io/ipfs/${cid}`;
        
        const response = await fetch(gatewayUrl, {
            headers: {
                'Accept': 'application/json'
            }
        });
        if (!response.ok) {
            throw new Error(`IPFS fetch failed: ${response.status} ${response.statusText}`);
        }
        const data = await response.json();
        return data;
        
    } catch (error) {
        console.error(`Failed to fetch from IPFS CID ${cid}:`, error);
        
        // Fallback: try different gateways
        const fallbackGateways = [
            `https://cloudflare-ipfs.com/ipfs/${cid}`,
            `https://gateway.pinata.cloud/ipfs/${cid}`,
            `https://dweb.link/ipfs/${cid}`
        ];
        
        for (const gateway of fallbackGateways) {
            try {
                const response = await fetch(gateway, {
                    headers: { 'Accept': 'application/json' }
                });
                if (response.ok) {
                    return await response.json();
                }
            } catch (e) {
                continue;
            }
        }
        
        throw new Error(`All IPFS gateways failed for CID: ${cid}`);
    }
}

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
        if (!registration.metadata) {
            res.status(400).json({ 
                success: false,
                error: 'Artwork metadata is required' 
            });
            return;
        }
        
        const metadata = registration.metadata;
        const cid = await uploadToIPFS(metadata);
        const result = await blockchainService.registerArtwork(cid);
        
        const response: APIResponse<{ 
            did: string; 
            txHash: string; 
            cid: string;
            ipfsUrl: string;
            metadata: any;
        }> = {
            success: true,
            data: {
                did: result.did,
                txHash: result.txHash,
                cid: cid,
                ipfsUrl: `https://ipfs.io/ipfs/${cid}`,
                metadata: metadata
            }
        };
        res.json(response);
    } catch (error) {
        console.error('Artwork registration error:', error);
        const response: APIResponse<null> = {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
        };
        res.status(500).json(response);
    }
});


async function uploadToIPFS(metadata: any): Promise<string> {
  try {
    const jsonString = JSON.stringify(metadata, null, 2);
    const formData = new FormData();
    const blob = new Blob([jsonString], { type: 'application/json' });
    formData.append('file', blob);
    
    const response = await fetch('http://127.0.0.1:5001/api/v0/add', {
      method: 'POST',
      body: formData
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`IPFS upload failed: ${response.status} - ${errorText}`);
    }
    
    const result = await response.json();
    console.log('IPFS uploaded with CID:', result.Hash);
    return result.Hash;
    
  } catch (error) {
    console.error('IPFS upload error:', error);
    throw new Error(`IPFS upload failed: ${error}`);

    // Fallback to public IPFS API
    /*
    try {
      console.log('Trying fallback to Pinata...');
      const response = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'pinata_api_key': process.env.PINATA_API_KEY || '',
          'pinata_secret_api_key': process.env.PINATA_SECRET_API_KEY || ''
        },
        body: JSON.stringify({
          pinataContent: metadata,
          pinataMetadata: {
            name: `artwork-${Date.now()}.json`
          }
        })
      });
      
      if (!response.ok) {
        throw new Error(`Fallback IPFS upload failed: ${response.statusText}`);
      }
      
      const result = await response.json();
      return result.IpfsHash;
    } catch (fallbackError) {
      throw new Error(`All IPFS upload methods failed: ${error}`);
    }
    */
  }
}

