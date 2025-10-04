import request from 'supertest';
import express from 'express';

// Simple test to verify the basic setup
describe('Server Setup', () => {
  const app = express();
  
  app.get('/api/health', (req, res) => {
    res.json({ message: 'MeowMinder API is running!', status: 'healthy' });
  });

  it('should respond to health check', async () => {
    const response = await request(app)
      .get('/api/health')
      .expect(200);
    
    expect(response.body.message).toBe('MeowMinder API is running!');
    expect(response.body.status).toBe('healthy');
  });
});