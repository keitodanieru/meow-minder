#!/usr/bin/env node

/**
 * Quick test script to verify backend can start without errors
 * Run this before starting the full development server
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('🐱 Testing MeowMinder Backend Startup...\n');

// Change to backend directory
process.chdir(__dirname);

console.log('📁 Current directory:', process.cwd());
console.log('📦 Checking if node_modules exists...');

const fs = require('fs');
if (!fs.existsSync('node_modules')) {
  console.log('❌ node_modules not found. Please run: npm install');
  process.exit(1);
}

console.log('✅ node_modules found');
console.log('🔧 Checking TypeScript compilation...');

// Test TypeScript compilation
const tscProcess = spawn('npx', ['tsc', '--noEmit'], {
  stdio: 'pipe',
  shell: true
});

let tscOutput = '';
let tscError = '';

tscProcess.stdout.on('data', (data) => {
  tscOutput += data.toString();
});

tscProcess.stderr.on('data', (data) => {
  tscError += data.toString();
});

tscProcess.on('close', (code) => {
  if (code === 0) {
    console.log('✅ TypeScript compilation successful');
    console.log('🎉 Backend should start without errors!');
    console.log('\n🚀 To start the backend server, run:');
    console.log('   npm run dev');
  } else {
    console.log('❌ TypeScript compilation failed');
    console.log('\n📋 Compilation errors:');
    console.log(tscError || tscOutput);
    console.log('\n🔧 Please fix the TypeScript errors above before starting the server.');
  }
});

tscProcess.on('error', (error) => {
  console.log('❌ Error running TypeScript compiler:', error.message);
  console.log('💡 Make sure TypeScript is installed: npm install -g typescript');
});