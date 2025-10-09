const express = require("express");
const path = require("path");
const { MongoClient, ObjectId } = require("mongodb");
const bodyParser = require("body-parser");

const app = express();
const PORT = process.env.PORT || 3000;

const uri =
  "mongodb+srv://mespinoza1986:pyBFtHXZlrHebCLI@sensoresupload.bv7ethm.mongodb.net/?retryWrites=true&w=majority&appName=SensoresUpload";

const client = new MongoClient(uri);
let db;

// Middleware
app.use(express.static(path.join(__dirname, "public")));
app.use("/private", express.static(path.join(__dirname, "private")));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// =====================
// Endpoints sensores
// =====================
/*app.get("/api/lecturas", async (req, res) => {
  try {
    const lecturas = await db
      .collection("lecturas")
      .find({})
      .sort({ fecha_hora: -1 })
      .limit(50)
      .toArray();
    res.json(lecturas);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error obteniendo lecturas");
  }
});*/

app.get("/api/lecturas", async (req, res) => {
  try {
    // Leer el parámetro ?limit=100 del query string
    const limit = req.query.limit ? parseInt(req.query.limit) : 50;

    const lecturas = await db
      .collection("lecturas")
      .find({})
      .sort({ fecha_hora: -1 })
      .limit(limit)  // usar el valor del query
      .toArray();

    res.json(lecturas);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error obteniendo lecturas");
  }
});

// =====================
// Endpoints máximos
// =====================
app.post("/api/maximos", async (req, res) => {
  try {
    const { temperatura, humedad_min, humedad_max, gas, luz } = req.body;

    const maximos = {
      temperatura: parseFloat(temperatura),
      humedad: {
        min: parseFloat(humedad_min),
        max: parseFloat(humedad_max),
      },
      gas: parseFloat(gas),
      luz: parseFloat(luz),
      fecha_hora: new Date(),
    };

    await db
      .collection("maximos")
      .updateOne({}, { $set: maximos }, { upsert: true });

    res.json({ mensaje: "Datos guardados correctamente", maximos });
  } catch (err) {
    console.error("Error guardando máximos:", err);
    res
      .status(500)
      .json({ mensaje: "Hubo un error, los datos no se guardaron" });
  }
});

app.get("/api/maximos", async (req, res) => {
  try {
    const ultimo = await db.collection("maximos").findOne({});
    res.json(ultimo || {});
  } catch (err) {
    console.error("Error obteniendo máximos:", err);
    res.status(500).send("Error obteniendo máximos");
  }
});

// =====================
// Endpoints nutrientes
// =====================

// Obtener todas las horas
app.get("/api/nutrientes", async (req, res) => {
  try {
    const horas = await db.collection("nutrientes").find({}).toArray();
    res.json(horas);
  } catch (err) {
    console.error("Error obteniendo nutrientes:", err);
    res.status(500).send("Error obteniendo nutrientes");
  }
});

// Agregar nueva hora
app.post("/api/nutrientes", async (req, res) => {
  try {
    const { hora } = req.body;
    if (!hora) return res.status(400).json({ mensaje: "Hora requerida" });

    const doc = { hora, fecha_creacion: new Date() };
    const result = await db.collection("nutrientes").insertOne(doc);

    res.json({ mensaje: "Hora agregada correctamente", _id: result.insertedId, hora });
  } catch (err) {
    console.error("Error agregando hora:", err);
    res.status(500).send("Error agregando hora");
  }
});

// Modificar hora
app.put("/api/nutrientes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { hora } = req.body;
    if (!hora) return res.status(400).json({ mensaje: "Hora requerida" });

    await db
      .collection("nutrientes")
      .updateOne({ _id: new ObjectId(id) }, { $set: { hora } });

    res.json({ mensaje: "Hora modificada correctamente", hora });
  } catch (err) {
    console.error("Error modificando hora:", err);
    res.status(500).send("Error modificando hora");
  }
});

// Eliminar hora
app.delete("/api/nutrientes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await db.collection("nutrientes").deleteOne({ _id: new ObjectId(id) });

    res.json({ mensaje: "Hora eliminada correctamente" });
  } catch (err) {
    console.error("Error eliminando hora:", err);
    res.status(500).send("Error eliminando hora");
  }
});

// =====================
// Rutas HTML
// =====================
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public/index.html"));
});

app.get("/sensores", (req, res) => {
  res.sendFile(path.join(__dirname, "public/sensores.html"));
});

app.get("/ajustar-maximos", (req, res) => {
  res.sendFile(path.join(__dirname, "public/ajustar-maximos.html"));
});

app.get("/nutrientes", (req, res) => {
  res.sendFile(path.join(__dirname, "public/nutrientes.html"));
});

// =====================
// Iniciar servidor
// =====================
async function startServer() {
  try {
    await client.connect();
    db = client.db("sensores_db");
    console.log("Conectado a MongoDB");

    app.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Error conectando a MongoDB:", err);
  }
}

startServer();
