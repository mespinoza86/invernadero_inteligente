# -*- coding: utf-8 -*-

import serial
import RPi.GPIO as GPIO
import time
from datetime import datetime
from pymongo import MongoClient
import tkinter as tk
import numpy as np

# =====================
# Variables globales de control
# =====================
activo = False
fin = 0
temperatura_check = False
humedad_check = True
sistema_riego_activo = False
ventilador_activo = False
nebulizador_activo = False

# =====================
# Listas para promedio de sensores
# =====================
VENTANA_SEGUNDOS = 3  # Promediar últimos 3 segundos
lecturas_temperatura = []
lecturas_humedad2 = []
lecturas_humedad = []
lecturas_luz = []
lecturas_gas = []

# =====================
# Funciones de conversión
# =====================
def filtrar_outliers(valores):
    if len(valores) == 0:
        return []
    arr = np.array(valores)
    media = np.mean(arr)
    std = np.std(arr)
    filtrados = arr[(arr > media - 2*std) & (arr < media + 2*std)]
    return filtrados

def agregar_lectura(lista, valor):
    ahora = time.time()
    lista.append((ahora, valor))
    while lista and ahora - lista[0][0] > VENTANA_SEGUNDOS:
        lista.pop(0)

def promedio_filtrado(lista):
    if not lista:
        return 0
    valores = [v for t, v in lista]
    filtrados = filtrar_outliers(valores)
    if len(filtrados) == 0:
        return np.mean(valores)
    return np.mean(filtrados)

def calcular_valor_real_temperatura(digital_value_out):
    v_out = digital_value_out * 3.3 / 4095
    temperatura = -31.42 * v_out + 39.91
    agregar_lectura(lecturas_temperatura, temperatura)
    return promedio_filtrado(lecturas_temperatura)

def calcular_cantidad_luminica(digital_luz_out):
    valor = (4095 - digital_luz_out) * 100 / 4095
    agregar_lectura(lecturas_luz, valor)
    return promedio_filtrado(lecturas_luz)

def calcular_cantidad_humedad(digital_humedad_out):
    valor = ((digital_humedad_out - 1000) * 100) / 3095
    agregar_lectura(lecturas_humedad, valor)
    return promedio_filtrado(lecturas_humedad)

def calcular_cantidad_agua(digital_agua_out):
    valor = ((digital_agua_out - 1000) * 100) / 3095
    agregar_lectura(lecturas_humedad2, valor)
    return promedio_filtrado(lecturas_humedad2)

# =====================
# Configuración de puerto serie
# =====================
puerto = '/dev/ttyUSB0'
baudrate = 115200
ser = serial.Serial(puerto, baudrate, timeout=1)
time.sleep(2)

# =====================
# Configuración de GPIO
# =====================
GPIO.setmode(GPIO.BCM)
GPIO.setup(18, GPIO.OUT)  # Riego
GPIO.setup(23, GPIO.OUT)  # Ventilador
GPIO.setup(24, GPIO.OUT)  # Nebulizador
GPIO.output(23, GPIO.LOW)
GPIO.output(24, GPIO.LOW)

# =====================
# Conexión a MongoDB
# =====================
mongo_uri = "mongodb+srv://mespinoza1986:pyBFtHXZlrHebCLI@sensoresupload.bv7ethm.mongodb.net/?retryWrites=true&w=majority&appName=SensoresUpload"
cliente = MongoClient(mongo_uri)
db = cliente["sensores_db"]
coleccion = db["lecturas"]
print("Conectado a MongoDB Atlas")

ultimo_envio = time.time()
intervalo_envio = 5*60
ultima_lectura = None

# =====================
# Obtener máximos desde DB
# =====================
def obtener_maximos():
    try:
        doc = db["maximos"].find_one({})
        if doc:
            return {
                "temperatura": doc.get("temperatura", 28.0),
                "humedad_min": doc.get("humedad", {}).get("min", 40.0),
                "humedad_max": doc.get("humedad", {}).get("max", 60.0),
                "gas": doc.get("gas", 400),
                "luz": doc.get("luz", 70)
            }
        else:
            return {
                "temperatura": 28.0,
                "humedad_min": 40.0,
                "humedad_max": 60.0,
                "gas": 400,
                "luz": 70
            }
    except Exception as e:
        print("Error al obtener máximos:", e)
        return {
            "temperatura": 28.0,
            "humedad_min": 40.0,
            "humedad_max": 60.0,
            "gas": 400,
            "luz": 70
        }

maximos = obtener_maximos()
ultimo_update_maximos = time.time()
intervalo_update_maximos = 60  # refrescar cada 60s

# =====================
# GUI Tkinter
# =====================
root = tk.Tk()
root.title("Monitoreo de Sensores ESP32")
root.geometry("600x400")
root.resizable(False, False)

# Labels de sensores
labels = {}
for idx, sensor in enumerate(["Temperatura (C)", "Humedad2 (%)", "Humedad (%)", "Luz (%)", "Gas"]):
    tk.Label(root, text=sensor, font=("Arial", 14)).grid(row=idx, column=0, sticky="w", padx=10, pady=5)
    labels[sensor] = tk.Label(root, text="0", font=("Arial", 14))
    labels[sensor].grid(row=idx, column=1, padx=10, pady=5)

# Estado de sistemas
estado_labels = {}
alert_labels = {}
for idx, sistema in enumerate(["Riego", "Ventilador", "Nebulizador"]):
    tk.Label(root, text=sistema, font=("Arial", 12, "bold")).grid(row=idx, column=2, sticky="w", padx=10, pady=5)
    estado_labels[sistema] = tk.Label(root, text="APAGADO", font=("Arial", 12), fg="red")
    estado_labels[sistema].grid(row=idx, column=3, sticky="w", padx=10, pady=5)
    alert_labels[sistema] = tk.Label(root, text="", font=("Arial", 10), fg="red")
    alert_labels[sistema].grid(row=idx, column=4, sticky="w", padx=10, pady=5)

# =====================
# Función de control de sensores
# =====================
def control_sensores(temperatura, humedad2, humedad, gas):
    global activo, fin, temperatura_check, humedad_check
    global sistema_riego_activo, ventilador_activo, nebulizador_activo, maximos

    # Temperatura
    if temperatura > maximos["temperatura"] and not activo and not temperatura_check:
        try:
            GPIO.output(23, GPIO.HIGH)
            GPIO.output(24, GPIO.HIGH)
            inicio = time.time()
            fin = inicio + 60
            activo = True
            temperatura_check = True
            ventilador_activo = True
            nebulizador_activo = True
        except:
            pass

    if activo and temperatura_check and time.time() >= fin:
        GPIO.output(23, GPIO.LOW)
        GPIO.output(24, GPIO.LOW)
        activo = False
        fin = 0
        ventilador_activo = False
        nebulizador_activo = False

    if temperatura < maximos["temperatura"] and temperatura_check:
        temperatura_check = False

    # Humedad (usar rango min y max)
    if humedad < maximos["humedad_min"] and humedad2 < maximos["humedad_min"] and humedad_check:
        try:
            GPIO.output(18, GPIO.HIGH)
            humedad_check = False
            sistema_riego_activo = True
        except:
            pass

    if humedad < maximos["humedad_min"] and humedad2 < maximos["humedad_min"]:
        GPIO.output(18, GPIO.LOW)
        sistema_riego_activo = False

    if humedad > maximos["humedad_max"] and humedad2 > maximos["humedad_max"]:
        humedad_check = True

    # Actualizar estado GUI
    estado_labels["Riego"].config(text="ENCENDIDO" if sistema_riego_activo else "APAGADO",
                                  fg="green" if sistema_riego_activo else "red")
    estado_labels["Ventilador"].config(text="ENCENDIDO" if ventilador_activo else "APAGADO",
                                       fg="green" if ventilador_activo else "red")
    estado_labels["Nebulizador"].config(text="ENCENDIDO" if nebulizador_activo else "APAGADO",
                                        fg="green" if nebulizador_activo else "red")

    # Mostrar causa
    alert_labels["Riego"].config(text="Humedad baja" if sistema_riego_activo else "")
    alert_labels["Ventilador"].config(text="Temperatura alta" if ventilador_activo else "")
    alert_labels["Nebulizador"].config(text="Temperatura alta" if nebulizador_activo else "")

# =====================
# Función para leer sensores y actualizar GUI
# =====================
def leer_sensores():
    global ultima_lectura, ultimo_envio, maximos, ultimo_update_maximos

    # refrescar máximos cada minuto
    if time.time() - ultimo_update_maximos > intervalo_update_maximos:
        maximos = obtener_maximos()
        print("Máximos actualizados desde DB:", maximos)
        ultimo_update_maximos = time.time()

    linea = ser.readline().decode('utf-8').strip()
    if linea:
        try:
            valores = [int(v) for v in linea.split(',')]
            if len(valores) < 5:
                root.after(100, leer_sensores)
                return

            temperatura = calcular_valor_real_temperatura(valores[0])
            humedad2 = calcular_cantidad_agua(valores[1])
            humedad = calcular_cantidad_humedad(valores[3])
            luz = calcular_cantidad_luminica(valores[2])
            gas = valores[4]

            # Actualizar GUI
            labels["Temperatura (C)"].config(text=f"{temperatura:.2f}")
            labels["Humedad2 (%)"].config(text=f"{humedad2:.2f}")
            labels["Humedad (%)"].config(text=f"{humedad:.2f}")
            labels["Luz (%)"].config(text=f"{luz:.2f}")
            labels["Gas"].config(text=f"{gas}")

            # Control
            control_sensores(temperatura, humedad2, humedad, gas)

            # Guardar lectura
            ultima_lectura = {
                "fecha_hora": datetime.now(),
                "temperatura": temperatura,
                "agua": humedad2,
                "humedad": humedad,
                "luz": luz,
                "gas": gas
            }

            if time.time() - ultimo_envio >= intervalo_envio:
                coleccion.insert_one(ultima_lectura)
                print("Datos guardados en MongoDB:", ultima_lectura)
                ultimo_envio = time.time()

        except Exception as e:
            print("Error al leer linea:", e)

    root.after(100, leer_sensores)

# =====================
# Iniciar lectura
# =====================
root.after(100, leer_sensores)
root.mainloop()

# =====================
# Cerrar conexiones
# =====================
GPIO.cleanup()
ser.close()
cliente.close()