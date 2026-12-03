const express = require('express');
const { createPool } = require('./db');

const app = express();
app.use(express.json());

let db;

function handleError(res, error) {
  console.error(error);
  res.status(500).json({ error: 'Database request failed' });
}

app.post('/products', async (req, res) => {
  const { ProductName, Price, StockQuantity, SupplierID } = req.body;
  try {
    const [result] = await db.execute(
      'INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)',
      [ProductName, Price, StockQuantity, SupplierID]
    );
    res.status(201).json({ ProductID: result.insertId });
  } catch (error) { handleError(res, error); }
});

app.get('/products', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Products');
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get('/products/:id', async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM Products WHERE ProductID = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  } catch (error) { handleError(res, error); }
});

app.put('/products/:id', async (req, res) => {
  const { ProductName, Price, StockQuantity, SupplierID } = req.body;
  try {
    const [result] = await db.execute(
      'UPDATE Products SET ProductName = ?, Price = ?, StockQuantity = ?, SupplierID = ? WHERE ProductID = ?',
      [ProductName, Price, StockQuantity, SupplierID, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Product not found' });
    res.json({ message: 'Product updated' });
  } catch (error) { handleError(res, error); }
});

app.delete('/products/:id', async (req, res) => {
  try {
    const [result] = await db.execute('DELETE FROM Products WHERE ProductID = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Product not found' });
    res.json({ message: 'Product deleted' });
  } catch (error) { handleError(res, error); }
});

app.post('/suppliers', async (req, res) => {
  const { SupplierName, ContactNumber } = req.body;
  try {
    const [result] = await db.execute(
      'INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)',
      [SupplierName, ContactNumber]
    );
    res.status(201).json({ SupplierID: result.insertId });
  } catch (error) { handleError(res, error); }
});

app.get('/suppliers', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Suppliers');
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.put('/suppliers/:id', async (req, res) => {
  const { SupplierName, ContactNumber } = req.body;
  try {
    const [result] = await db.execute(
      'UPDATE Suppliers SET SupplierName = ?, ContactNumber = ? WHERE SupplierID = ?',
      [SupplierName, ContactNumber, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Supplier not found' });
    res.json({ message: 'Supplier updated' });
  } catch (error) { handleError(res, error); }
});

app.delete('/suppliers/:id', async (req, res) => {
  try {
    const [result] = await db.execute('DELETE FROM Suppliers WHERE SupplierID = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Supplier not found' });
    res.json({ message: 'Supplier deleted' });
  } catch (error) { handleError(res, error); }
});

app.post('/sales', async (req, res) => {
  const { ProductID, QuantitySold, SaleDate } = req.body;
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [products] = await connection.execute(
      'SELECT StockQuantity FROM Products WHERE ProductID = ? FOR UPDATE',
      [ProductID]
    );
    if (!products.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Product not found' });
    }
    if (products[0].StockQuantity < QuantitySold) {
      await connection.rollback();
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    const [result] = await connection.execute(
      'INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)',
      [ProductID, QuantitySold, SaleDate]
    );
    await connection.execute(
      'UPDATE Products SET StockQuantity = StockQuantity - ? WHERE ProductID = ?',
      [QuantitySold, ProductID]
    );
    await connection.commit();
    res.status(201).json({ SaleID: result.insertId });
  } catch (error) {
    await connection.rollback();
    handleError(res, error);
  } finally {
    connection.release();
  }
});

app.get('/sales', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Sales');
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get('/sales/product/:id', async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM Sales WHERE ProductID = ?', [req.params.id]);
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.post('/schema/products/category', async (_req, res) => {
  try {
    await db.query('ALTER TABLE Products ADD COLUMN Category VARCHAR(100)');
    res.json({ message: 'Category added' });
  } catch (error) { handleError(res, error); }
});

app.delete('/schema/products/category', async (_req, res) => {
  try {
    await db.query('ALTER TABLE Products DROP COLUMN Category');
    res.json({ message: 'Category dropped' });
  } catch (error) { handleError(res, error); }
});

app.put('/schema/suppliers/contact-number', async (_req, res) => {
  try {
    await db.query('ALTER TABLE Suppliers MODIFY ContactNumber VARCHAR(15)');
    res.json({ message: 'ContactNumber changed to VARCHAR(15)' });
  } catch (error) { handleError(res, error); }
});

app.put('/schema/products/product-name-not-null', async (_req, res) => {
  try {
    await db.query('ALTER TABLE Products MODIFY ProductName VARCHAR(100) NOT NULL');
    res.json({ message: 'ProductName is now NOT NULL' });
  } catch (error) { handleError(res, error); }
});

app.post('/seed', async (_req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [existing] = await connection.execute(
      'SELECT SupplierID FROM Suppliers WHERE SupplierName = ?', ['FreshFoods']
    );
    let supplierID;
    if (existing.length) {
      supplierID = existing[0].SupplierID;
    } else {
      const [supplier] = await connection.execute(
        'INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)',
        ['FreshFoods', '01001234567']
      );
      supplierID = supplier.insertId;
    }

    const productIDs = {};
    for (const product of [
      ['Milk', 15.00, 50],
      ['Bread', 10.00, 30],
      ['Eggs', 20.00, 40],
    ]) {
      const [found] = await connection.execute(
        'SELECT ProductID FROM Products WHERE ProductName = ? AND SupplierID = ?',
        [product[0], supplierID]
      );
      if (found.length) {
        productIDs[product[0]] = found[0].ProductID;
      } else {
        const [created] = await connection.execute(
          'INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)',
          [...product, supplierID]
        );
        productIDs[product[0]] = created.insertId;
      }
    }

    const [sale] = await connection.execute(
      'SELECT SaleID FROM Sales WHERE ProductID = ? AND QuantitySold = 2 AND SaleDate = ?',
      [productIDs.Milk, '2025-05-20']
    );
    if (!sale.length) {
      await connection.execute(
        'INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, 2, ?)',
        [productIDs.Milk, '2025-05-20']
      );
    }

    await connection.commit();
    res.json({ message: 'Seed data inserted' });
  } catch (error) {
    await connection.rollback();
    handleError(res, error);
  } finally {
    connection.release();
  }
});

app.put('/actions/bread-price', async (_req, res) => {
  try {
    const [result] = await db.execute('UPDATE Products SET Price = 25.00 WHERE ProductName = ?', ['Bread']);
    res.json({ updated: result.affectedRows });
  } catch (error) { handleError(res, error); }
});

app.delete('/actions/eggs', async (_req, res) => {
  try {
    const [result] = await db.execute('DELETE FROM Products WHERE ProductName = ?', ['Eggs']);
    res.json({ deleted: result.affectedRows });
  } catch (error) { handleError(res, error); }
});

app.get('/reports/quantity-sold', async (_req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT p.ProductID, p.ProductName, COALESCE(SUM(s.QuantitySold), 0) AS TotalQuantitySold FROM Products p LEFT JOIN Sales s ON p.ProductID = s.ProductID GROUP BY p.ProductID, p.ProductName'
    );
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get('/reports/highest-stock', async (_req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM Products ORDER BY StockQuantity DESC LIMIT 1'
    );
    res.json(rows[0] || null);
  } catch (error) { handleError(res, error); }
});

app.get('/reports/suppliers-starting-f', async (_req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM Suppliers WHERE SupplierName LIKE 'F%'");
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get('/reports/never-sold', async (_req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT p.* FROM Products p LEFT JOIN Sales s ON p.ProductID = s.ProductID WHERE s.ProductID IS NULL'
    );
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get('/reports/sales-details', async (_req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT p.ProductName, s.QuantitySold, s.SaleDate FROM Sales s JOIN Products p ON s.ProductID = p.ProductID'
    );
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.post('/permissions/store-manager', async (_req, res) => {
  const host = process.env.DB_HOST || 'localhost';
  const password = process.env.STORE_MANAGER_PASSWORD || 'change_me';
  const database = process.env.DB_NAME || 'retail_store';
  const account = `'store_manager'@${db.escape(host)}`;
  try {
    await db.query(`CREATE USER IF NOT EXISTS ${account} IDENTIFIED BY ${db.escape(password)}`);
    await db.query(`GRANT SELECT, INSERT, UPDATE ON ${db.escapeId(database)}.* TO ${account}`);
    await db.query(`REVOKE UPDATE ON ${db.escapeId(database)}.* FROM ${account}`);
    await db.query(`GRANT DELETE ON ${db.escapeId(database)}.Sales TO ${account}`);
    res.json({ message: 'store_manager permissions configured' });
  } catch (error) { handleError(res, error); }
});

async function start() {
  db = await createPool();
  const schema = require('fs').readFileSync(require('path').join(__dirname, 'schema.sql'), 'utf8');
  const statements = schema.split(';').map((statement) => statement.trim()).filter(Boolean);
  for (const statement of statements) await db.query(statement);
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log(`Server listening on port ${port}`));
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
