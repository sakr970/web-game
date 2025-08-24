#!/usr/bin/env node

import ngrok from 'ngrok';

const CLIENT_PORT = 3000;

async function createTunnel() {

  try {
    // Create tunnel for frontend (which will proxy to backend)
    const clientUrl = await ngrok.connect({
      port: CLIENT_PORT,
      authtoken_from_env: true // Uses NGROK_AUTHTOKEN env var if available
    });

    console.log('\nTunnel created successfully!');
    console.log(`Tunnel: ${clientUrl}`);
    console.log('\nYour frontend is now accessible via the tunnel URL.');
    console.log('To stop tunnel: Press Ctrl+C or run "npx ngrok kill"');
    // Keep the process alive
    process.on('SIGINT', async () => {
      console.log('\nShutting down tunnel...');
      await ngrok.kill();
      console.log('Tunnel closed.');
      process.exit(0);
    });

    // Keep process running
    console.log('\nTunnels are running. Press Ctrl+C to stop...');
    
  } catch (error) {
    console.error('Error creating tunnels:', error.message);
    
    if (error.message.includes('authtoken')) {
      console.log('\nIt looks like you need to authenticate with ngrok:');
      console.log('1. Sign up at https://ngrok.com');
      console.log('2. Get your authtoken from https://dashboard.ngrok.com/get-started/your-authtoken');
      console.log('3. Run: npx ngrok authtoken <your-token>');
      console.log('   OR set environment variable: NGROK_AUTHTOKEN=<your-token>');
    }
    
    process.exit(1);
  }
}

// Check if ports are likely to be in use
async function checkPorts() {
  console.log(`Make sure your development servers are running:`);
  console.log(`   - Client: npm run client:dev (port ${CLIENT_PORT})`);
  console.log(`   - Server: npm run server:dev (port 5000)`);
  console.log('');
}

async function main() {
  await checkPorts();
  await createTunnel();
}

main().catch(console.error);