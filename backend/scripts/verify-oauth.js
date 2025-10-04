#!/usr/bin/env node

/**
 * Script to verify OAuth integration setup
 */

const dotenv = require('dotenv');
const { google } = require('googleapis');

// Load environment variables
dotenv.config();

function checkEnvironmentVariables() {
  console.log('🔍 Checking environment variables...');
  
  const requiredVars = [
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'GOOGLE_REDIRECT_URI'
  ];

  const missing = requiredVars.filter(varName => !process.env[varName] || process.env[varName] === 'your-google-client-id');
  
  if (missing.length > 0) {
    console.log('❌ Missing or placeholder environment variables:');
    missing.forEach(varName => {
      console.log(`   - ${varName}: ${process.env[varName] || 'undefined'}`);
    });
    console.log('\n📝 Please update your .env file with actual Google OAuth credentials');
    console.log('   Get them from: https://console.cloud.google.com/');
    return false;
  }

  console.log('✅ All required environment variables are set');
  return true;
}

function testOAuthClientCreation() {
  console.log('\n🔧 Testing OAuth client creation...');
  
  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    const scopes = [
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/calendar.events'
    ];

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent'
    });

    console.log('✅ OAuth client created successfully');
    console.log('✅ Authorization URL generated');
    console.log(`   URL: ${authUrl.substring(0, 100)}...`);
    return true;
  } catch (error) {
    console.log('❌ Failed to create OAuth client:', error.message);
    return false;
  }
}

function displaySetupInstructions() {
  console.log('\n📋 Google Calendar API Setup Instructions:');
  console.log('1. Go to https://console.cloud.google.com/');
  console.log('2. Create a new project or select existing one');
  console.log('3. Enable the Google Calendar API');
  console.log('4. Create OAuth 2.0 credentials (Web application)');
  console.log('5. Add authorized redirect URI:', process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback');
  console.log('6. Copy Client ID and Client Secret to your .env file');
}

async function main() {
  console.log('🐱 MeowMinder OAuth Integration Verification\n');

  const envOk = checkEnvironmentVariables();
  
  if (!envOk) {
    displaySetupInstructions();
    process.exit(1);
  }

  const oauthOk = testOAuthClientCreation();
  
  if (!oauthOk) {
    console.log('\n❌ OAuth setup verification failed');
    displaySetupInstructions();
    process.exit(1);
  }

  console.log('\n🎉 OAuth integration setup looks good!');
  console.log('   You can now test the integration by:');
  console.log('   1. Starting the server: npm run dev');
  console.log('   2. Making a request to: GET /api/oauth/google/initiate');
  console.log('   3. Following the OAuth flow');
}

main().catch(console.error);