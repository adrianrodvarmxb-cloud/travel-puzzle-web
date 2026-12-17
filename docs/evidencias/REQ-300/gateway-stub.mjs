import http from 'node:http';
http.createServer((req, res) => {
  let b = ''; req.on('data', c => b += c); req.on('end', () => {
    const { op, payload } = JSON.parse(b || '{}');
    const canceled = payload?.refNumber === 'PRUEBA-CANCEL';
    const data = op === 'getBooking'
      ? { refNumber: payload.refNumber, eventId: 1, status: canceled ? 'canceled' : 'active', canBeCanceled: canceled ? 0 : 1, canBeEdited: canceled ? 0 : 1, createdAt: 0 }
      : {};
    console.log(op, JSON.stringify(payload));
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ data }));
  });
}).listen(4999, () => console.log('stub 4999'));
