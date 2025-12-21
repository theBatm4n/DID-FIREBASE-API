# ArtDID FireBase cloud Functions API

The API endpoint that will be communicating with the smart contract and IPFS node

## Quick Start

### Prerequisites
- Node.js 18+
- FireBase CLI
- Git

### Setup & Run
```bash
# 1. Clone and install
git clone https://github.com/theBatm4n/DID-FIREBASE-API.git
cd api-endpoint/functions
npm install

# 2. Login to Firebase and select project
firebase login
firebase use --add  # Select your Firebase project

# 3. Set up environment variables
copy .env file to functions folder

# 4. Download IPFS desktop and set Kubo RPC API address to
/ip4/127.0.0.1/tcp/5001

# 5. Start Firebase emulator
npm run serve

# 6. Verify function is running
curl http://localhost:5001/YOUR-PROJECT-ID/us-central1/health
