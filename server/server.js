const express = require('express');
require('dotenv').config({ path: '../.env' });

// Constants
const PORT = process.env.BACKEND_PORT || 5000;
const app = express();


app.use(express.json());




app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

