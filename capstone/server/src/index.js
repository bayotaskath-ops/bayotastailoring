
const express = require('express')

const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: "Bayota's TSMS server is running"
  })
})

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
