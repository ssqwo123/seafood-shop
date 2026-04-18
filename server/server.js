const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// 数据文件路径
const dataDir = process.env.NODE_ENV === 'production' 
  ? '/app/data'
  : path.join(__dirname, '../data');
const dbFile = path.join(dataDir, 'shop.json');

// 确保数据目录存在
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 初始化数据库
function initDB() {
  if (!fs.existsSync(dbFile)) {
    const defaultData = {
      users: [{ id: 1, username: 'admin', password: bcrypt.hashSync('123456', 10) }],
      products: [],
      nextProductId: 1
    };
    fs.writeFileSync(dbFile, JSON.stringify(defaultData, null, 2));
    console.log('数据库初始化完成');
  }
}
initDB();

// 读取数据库
function readDB() {
  try {
    return JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  } catch (e) {
    initDB();
    return JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  }
}

// 写入数据库
function writeDB(data) {
  fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));
}

// 中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'xiaotiechuan-seafood-secret-key-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// 静态文件
app.use(express.static(path.join(__dirname, '../public')));
app.use('/admin', express.static(path.join(__dirname, '../admin')));
app.use('/images', express.static(path.join(__dirname, '../public/images')));

// 图片上传配置
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../public/images');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `product_${Date.now()}${ext}`);
  }
});
const upload = multer({ storage });

// ==================== API 路由 ====================

// 获取所有商品（公开）
app.get('/api/products', (req, res) => {
  const db = readDB();
  res.json(db.products || []);
});

// 获取单个商品（公开）
app.get('/api/products/:id', (req, res) => {
  const db = readDB();
  const product = db.products.find(p => p.id === parseInt(req.params.id));
  if (product) {
    res.json(product);
  } else {
    res.status(404).json({ error: '商品不存在' });
  }
});

// 管理员登录
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  const db = readDB();
  const user = db.users.find(u => u.username === username);
  
  if (user && bcrypt.compareSync(password, user.password)) {
    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({ success: true, message: '登录成功' });
  } else {
    res.status(401).json({ error: '用户名或密码错误' });
  }
});

// 管理员登出
app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// 检查登录状态
app.get('/api/admin/check', (req, res) => {
  if (req.session.userId) {
    res.json({ loggedIn: true, username: req.session.username });
  } else {
    res.json({ loggedIn: false });
  }
});

// 需要登录的中间件
const requireAuth = (req, res, next) => {
  if (req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: '请先登录' });
  }
};

// 添加商品（需登录）
app.post('/api/admin/products', requireAuth, upload.single('image'), (req, res) => {
  const { name, description, price, unit, stock } = req.body;
  const image = req.file ? `/images/${req.file.filename}` : null;
  
  const db = readDB();
  const product = {
    id: db.nextProductId,
    name,
    description: description || '',
    price: parseFloat(price),
    unit: unit || '斤',
    image,
    stock: parseInt(stock) || 0,
    createdAt: new Date().toISOString()
  };
  
  db.products.push(product);
  db.nextProductId++;
  writeDB(db);
  
  res.json({ success: true, id: product.id, image });
});

// 更新商品（需登录）
app.put('/api/admin/products/:id', requireAuth, upload.single('image'), (req, res) => {
  const { name, description, price, unit, stock, existingImage } = req.body;
  const image = req.file ? `/images/${req.file.filename}` : existingImage;
  
  const db = readDB();
  const product = db.products.find(p => p.id === parseInt(req.params.id));
  
  if (!product) {
    return res.status(404).json({ error: '商品不存在' });
  }
  
  product.name = name;
  product.description = description || '';
  product.price = parseFloat(price);
  product.unit = unit || '斤';
  product.image = image;
  product.stock = parseInt(stock) || 0;
  
  writeDB(db);
  res.json({ success: true });
});

// 删除商品（需登录）
app.delete('/api/admin/products/:id', requireAuth, (req, res) => {
  const db = readDB();
  const index = db.products.findIndex(p => p.id === parseInt(req.params.id));
  
  if (index === -1) {
    return res.status(404).json({ error: '商品不存在' });
  }
  
  // 删除商品图片
  const product = db.products[index];
  if (product.image) {
    const imagePath = path.join(__dirname, '../public', product.image);
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }
  }
  
  db.products.splice(index, 1);
  writeDB(db);
  res.json({ success: true });
});

// 前台首页
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// 后台管理页
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../admin/index.html'));
});

// 启动服务器
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 小铁船生鲜网站运行中: http://localhost:${PORT}`);
  console.log(`📦 后台管理: http://localhost:${PORT}/admin`);
  console.log(`🔑 默认账号: admin / 123456`);
});
