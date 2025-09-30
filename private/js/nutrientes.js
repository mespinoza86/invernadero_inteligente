document.addEventListener("DOMContentLoaded", async () => {
  const lista = document.getElementById("listaNutrientes");
  const btnAgregar = document.getElementById("btnAgregar");
  const formAgregar = document.getElementById("formAgregar");
  const inputHora = document.getElementById("nuevaHora");
  const btnConfirmar = document.getElementById("btnConfirmar");
  const btnCancelar = document.getElementById("btnCancelar");

  // Renderizar un item de hora
  function renderHora(item) {
    const div = document.createElement("div");
    div.classList.add("hora-item");
    div.dataset.id = item._id;

    const label = document.createElement("span");
    label.textContent = `Hora de alimentación: ${item.hora}`;
    label.classList.add("hora-label");

    const input = document.createElement("input");
    input.type = "time";
    input.value = item.hora;
    input.classList.add("hora-input");
    input.style.display = "none";

    const btnModificar = document.createElement("button");
    btnModificar.textContent = "✏️ Modificar";
    btnModificar.classList.add("btn");

    const btnEliminar = document.createElement("button");
    btnEliminar.textContent = "🗑️ Eliminar";
    btnEliminar.classList.add("btn", "secondary");

    // Modificar
    btnModificar.addEventListener("click", async () => {
      if (btnModificar.textContent.includes("Modificar")) {
        // Cambiar a modo edición
        label.style.display = "none";
        input.style.display = "inline-block";
        btnModificar.textContent = "💾 Guardar";
      } else {
        const nuevaHora = input.value;
        if (confirm(`¿Está seguro que quiere modificar la hora a ${nuevaHora}?`)) {
          const res = await fetch(`/api/nutrientes/${item._id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ hora: nuevaHora }),
          });
          if (res.ok) {
            label.textContent = `Hora de alimentación: ${nuevaHora}`;
            label.style.display = "inline";
            input.style.display = "none";
            btnModificar.textContent = "✏️ Modificar";
          }
        } else {
          label.style.display = "inline";
          input.style.display = "none";
          btnModificar.textContent = "✏️ Modificar";
        }
      }
    });

    // Eliminar
    btnEliminar.addEventListener("click", async () => {
      if (confirm(`¿Está seguro que quiere eliminar la hora ${item.hora}?`)) {
        const res = await fetch(`/api/nutrientes/${item._id}`, {
          method: "DELETE",
        });
        if (res.ok) {
          div.remove();
        }
      }
    });

    div.appendChild(label);
    div.appendChild(input);
    div.appendChild(btnModificar);
    div.appendChild(btnEliminar);

    lista.appendChild(div);
  }

  // Cargar horas desde BD
  async function cargarHoras() {
    lista.innerHTML = "";
    const res = await fetch("/api/nutrientes");
    if (res.ok) {
      const horas = await res.json();
      horas.forEach((h) => renderHora(h));
    }
  }

  // Mostrar formulario de agregar
  btnAgregar.addEventListener("click", () => {
    formAgregar.style.display = "block";
    inputHora.value = "";
  });

  // Cancelar
  btnCancelar.addEventListener("click", () => {
    formAgregar.style.display = "none";
    inputHora.value = "";
  });

  // Confirmar nueva hora
  btnConfirmar.addEventListener("click", async () => {
    const hora = inputHora.value;
    if (hora && /^([01]\d|2[0-3]):([0-5]\d)$/.test(hora)) {
      if (confirm(`¿Está seguro que quiere programar una alimentación para la hora ${hora}?`)) {
        const res = await fetch("/api/nutrientes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hora }),
        });
        if (res.ok) {
          const nuevo = await res.json();
          renderHora(nuevo);
          formAgregar.style.display = "none";
          inputHora.value = "";
        }
      }
    } else {
      alert("Por favor seleccione una hora válida en formato HH:MM");
    }
  });

  // Inicial
  await cargarHoras();
});
