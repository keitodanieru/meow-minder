#!/usr/bin/env node

/**
 * MeowMinder Setup Verification Script
 * Run this script to check if your development environment is properly configured
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🐱 MeowMinder Setup Verification\n');

const checks = [];

// Check Node.js version
function checkNodeVersion() {
  try {
    const version = process.version;
    const majorVersion = parseInt(version.slice(1).split('.')[0]);
    
    if (majorVersion >= 16) {
      checks.push({ name: 'Node.js Version', status: '✅', details: `${version} (OK)` });
    } else {
      checks.push({ name: 'Node.js Version', status: '❌', details: `${version} (Need v16+)` });
    }
  } catch (error) {
    checks.push({ name: 'Node.js Version', status: '❌', details: 'Not found' });
  }
}

// Check if directories exist
function checkDirectories() {
  const dirs = ['backend', 'frontend'];
  
  dirs.forEach(dir => {
    if (fs.existsSync(dir)) {
      checks.push({ name: `${dir} directory`, status: '✅', details: 'Found' });
    } else {
      checks.push({ name: `${dir} directory`, status: '❌', details: 'Missing' });
    }
  });
}

// Check package.json files
function checkPackageFiles() {
  const packages = [
    { path: 'backend/package.json', name: 'Backend package.json' },
    { path: 'frontend/package.json', name: 'Frontend package.json' }
  ];
  
  packages.forEach(pkg => {
    if (fs.existsSync(pkg.path)) {
      checks.push({ name: pkg.name, status: '✅', details: 'Found' });
    } else {
      checks.push({ name: pkg.name, status: '❌', details: 'Missing' });
    }
  });
}

// Check node_modules
function checkNodeModules() {
  const modules = [
    { path: 'backend/node_modules', name: 'Backend dependencies' },
    { path: 'frontend/node_modules', name: 'Frontend dependencies' }
  ];
  
  modules.forEach(mod => {
    if (fs.existsSync(mod.path)) {
      checks.push({ name: mod.name, status: '✅', details: 'Installed' });
    } else {
      checks.push({ name: mod.name, status: '⚠️', details: 'Run npm install' });
    }
  });
}

// Check environment files
function checkEnvFiles() {
  const envFiles = [
    { path: 'backend/.env', name: 'Backend .env', required: true },
    { path: 'frontend/.env', name: 'Frontend .env', required: false }
  ];
  
  envFiles.forEach(env => {
    if (fs.existsSync(env.path)) {
      checks.push({ name: env.name, status: '✅', details: 'Found' });
    } else {
      const status = env.required ? '❌' : '⚠️';
      const details = env.required ? 'Required - see setup guide' : 'Optional';
      checks.push({ name: env.name, status, details });
    }
  });
}

// Check if ports are available
function checkPorts() {
  const net = require('net');
  
  const checkPort = (port, name) => {
    return new Promise((resolve) => {
      const server = net.createServer();
      
      server.listen(port, () => {
        server.once('close', () => {
          resolve({ name, status: '✅', details: `Port ${port} available` });
        });
        server.close();
      });
      
      server.on('error', () => {
        resolve({ name, status: '⚠️', details: `Port ${port} in use` });
      });
    });
  };
  
  return Promise.all([
    checkPort(5000, 'Backend Port (5000)'),
    checkPort(5173, 'Frontend Port (5173)')
  ]);
}

// Check MongoDB connection (if possible)
function checkMongoDB() {
  try {
    // Try to check if MongoDB is running locally
    execSync('mongosh --eval "db.runCommand({ping: 1})" --quiet', { stdio: 'pipe' });
    checks.push({ name: 'MongoDB Connection', status: '✅', details: 'Local MongoDB responding' });
  } catch (error) {
    checks.push({ name: 'MongoDB Connection', status: '⚠️', details: 'Cannot connect (check if running)' });
  }
}

// Main verification function
async function runVerification() {
  console.log('Running checks...\n');
  
  checkNodeVersion();
  checkDirectories();
  checkPackageFiles();
  checkNodeModules();
  checkEnvFiles();
  checkMongoDB();
  
  // Check ports asynchronously
  const portChecks = await checkPorts();
  checks.push(...portChecks);
  
  // Display results
  console.log('📋 Verification Results:\n');
  
  checks.forEach(check => {
    console.log(`${check.status} ${check.name}: ${check.details}`);
  });
  
  // Summary
  const passed = checks.filter(c => c.status === '✅').length;
  const warnings = checks.filter(c => c.status === '⚠️').length;
  const failed = checks.filter(c => c.status === '❌').length;
  
  console.log('\n📊 Summary:');
  console.log(`✅ Passed: ${passed}`);
  console.log(`⚠️  Warnings: ${warnings}`);
  console.log(`❌ Failed: ${failed}`);
  
  if (failed > 0) {
    console.log('\n❌ Setup incomplete. Please check the failed items above.');
    console.log('📖 See SETUP_AND_TROUBLESHOOTING.md for detailed instructions.');
  } else if (warnings > 0) {
    console.log('\n⚠️  Setup mostly complete. Check warnings above.');
    console.log('📖 See SETUP_AND_TROUBLESHOOTING.md if you need help.');
  } else {
    console.log('\n🎉 Setup looks good! You should be ready to start development.');
    console.log('\n🚀 Next steps:');
    console.log('1. Start backend: cd backend && npm run dev');
    console.log('2. Start frontend: cd frontend && npm run dev');
    console.log('3. Open http://localhost:5173 in your browser');
  }
}

// Run the verification
runVerification().catch(error => {
  console.error('Error running verification:', error);
  process.exit(1);
});