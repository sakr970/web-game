#!/usr/bin/env node

import ngrok from 'ngrok';
import fs from 'fs';
import path from 'path';

const CLIENT_PORT = 3000;
const SERVER_PORT = 5000;

async function createTunnel() {

  try {
    // Create tunnel for backend server
    const serverUrl = await ngrok.connect({
      port: SERVER_PORT,
      authtoken_from_env: true // Uses NGROK_AUTHTOKEN env var if available
    });

    // Create tunnel for frontend 
    const clientUrl = await ngrok.connect({
      port: CLIENT_PORT,
      authtoken_from_env: true
    });

    // Update vite.config.ts proxy target to use backend tunnel
    const viteConfigPath = path.join(process.cwd(), 'vite.config.ts');
    let viteConfig = fs.readFileSync(viteConfigPath, 'utf8');
    
    // Store original for cleanup
    const originalViteConfig = viteConfig;
    
    // Replace the proxy target with the backend ngrok URL
    viteConfig = viteConfig.replace(
      /target: ['"]http:\/\/localhost:5000['"],/,
      `target: '${serverUrl}',`
    );
    
    fs.writeFileSync(viteConfigPath, viteConfig);

    console.log('\nTunnels created successfully!');
    console.log(`Frontend URL: ${clientUrl}`);
    console.log(`Backend URL: ${serverUrl}`);
    console.log(`Updated vite.config.ts proxy target to: ${serverUrl}`);
    console.log('\nShare this URL for others to join: ' + clientUrl);
    console.log('Vite will proxy socket.io requests to the backend tunnel.');
    console.log('To stop tunnel: Press Ctrl+C or run "npx ngrok kill"');
    // Keep the process alive
    process.on('SIGINT', async () => {
      console.log('\nShutting down tunnel...');
      
      // Restore original vite.config.ts
      try {
        fs.writeFileSync(viteConfigPath, originalViteConfig);
        console.log('Restored original vite.config.ts');
      } catch (error) {
        console.warn('Could not restore vite.config.ts:', error.message);
      }
      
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