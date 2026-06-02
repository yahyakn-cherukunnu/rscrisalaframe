// Photo Frame Generator - Application Logic

document.addEventListener("DOMContentLoaded", () => {
  // ==========================================
  // Application State
  // ==========================================
  const state = {
    activeStep: 1,
    uploadedImage: null,
    originalFileName: "framed_photo",
    selectedFrameId: null,
    zoom: 1.0,
    offsetX: 0,
    offsetY: 0,
    baseScale: 1.0,
    fitMode: "fill", // "fill" (cover) or "fit" (contain)
    polaroidText: "",
    isDragging: false,
    dragStart: { x: 0, y: 0 },
    imageOffsetStart: { x: 0, y: 0 }
  };

  // Image caches for vector overlays to prevent flickering during canvas redraws
  const frameImagesCache = {};

  // ==========================================
  // DOM Elements
  // ==========================================
  
  // Navigation Steps
  const stepTracker = document.getElementById("stepTracker");
  const stepNodes = [
    document.getElementById("node-1"),
    document.getElementById("node-2"),
    document.getElementById("node-3"),
    document.getElementById("node-4")
  ];
  const stepConnectors = [
    document.getElementById("conn-1"),
    document.getElementById("conn-2"),
    document.getElementById("conn-3")
  ];
  
  // Step Content Panels
  const stepSections = [
    document.getElementById("section-step1"),
    document.getElementById("section-step2"),
    document.getElementById("section-step3"),
    document.getElementById("section-step4")
  ];

  // Step 1: Upload elements
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const browseBtn = document.getElementById("browseBtn");

  // Step 2: Gallery elements
  const framesGrid = document.getElementById("framesGrid");
  const nextTo3Btn = document.getElementById("nextTo3");
  const backTo1Btn = document.getElementById("backTo1");

  // Step 3: Customize elements
  const previewCanvas = document.getElementById("previewCanvas");
  const previewViewport = document.getElementById("previewViewport");
  const canvasLoader = document.getElementById("canvasLoader");
  const sliderZoom = document.getElementById("sliderZoom");
  const zoomValLabel = document.getElementById("zoomVal");
  const sliderOffsetX = document.getElementById("sliderOffsetX");
  const offsetXValLabel = document.getElementById("offsetXVal");
  const sliderOffsetY = document.getElementById("sliderOffsetY");
  const offsetYValLabel = document.getElementById("offsetYVal");
  const polaroidTextVal = document.getElementById("polaroidText");
  const polaroidTextInputGroup = document.getElementById("polaroidTextInputGroup");
  const btnFill = document.getElementById("btnFill");
  const btnFit = document.getElementById("btnFit");
  const btnResetPos = document.getElementById("btnResetPos");
  const backTo2Btn = document.getElementById("backTo2");
  const btnGoToDownload = document.getElementById("btnGoToDownload");

  // Step 4: Download elements
  const finalImgPreview = document.getElementById("finalImgPreview");
  const downloadBtn = document.getElementById("downloadBtn");
  const startOverBtn = document.getElementById("startOverBtn");
  const backTo3Btn = document.getElementById("backTo3");

  // Global Dialog Popups
  const errorToast = document.getElementById("errorToast");
  const errorMessage = document.getElementById("errorMessage");
  const closeToast = document.getElementById("closeToast");
  const thankYouModal = document.getElementById("thankYouModal");
  const closeModalBtn = document.getElementById("closeModalBtn");

  const ctx = previewCanvas.getContext("2d");

  // ==========================================
  // Initialization & Preloading
  // ==========================================
  
  function init() {
    setupEventListeners();
    populateFramesGrid();
    preloadFrameVectors();
  }

  // Preload and process frame images dynamically in memory to extract transparency
  function preloadFrameVectors() {
    window.framesData.forEach(frame => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      
      img.onload = () => {
        // Perform pixel-level color removal on the loaded image
        const processedCanvas = makeColorTransparent(img, frame.colorToRemove);
        frameImagesCache[frame.id] = processedCanvas;
      };
      
      img.onerror = (err) => {
        console.error(`Failed to load frame image: ${frame.src}`, err);
      };
      
      img.src = frame.src;
    });
  }

  // Automatically removes solid black or white inside the central cutout area
  function makeColorTransparent(img, colorToRemove) {
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = img.naturalWidth || img.width;
    tempCanvas.height = img.naturalHeight || img.height;
    const tempCtx = tempCanvas.getContext("2d");
    tempCtx.drawImage(img, 0, 0);
    
    const imgData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
    const data = imgData.data;
    
    // Cutout processing region (bounding inside stamp outlines)
    // Processes pixels within 5% to 95% of width, and 10% to 85% of height
    const startX = Math.floor(tempCanvas.width * 0.05);
    const endX = Math.floor(tempCanvas.width * 0.95);
    const startY = Math.floor(tempCanvas.height * 0.10);
    const endY = Math.floor(tempCanvas.height * 0.85);
    
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const idx = (y * tempCanvas.width + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        
        if (colorToRemove === "white") {
          // check if pixel is pure white or very close to it
          if (r > 248 && g > 248 && b > 248) {
            data[idx + 3] = 0; // Transparent
          }
        } else if (colorToRemove === "black") {
          // check if pixel is pure black or very close to it
          if (r < 15 && g < 15 && b < 15) {
            data[idx + 3] = 0; // Transparent
          }
        }
      }
    }
    
    tempCtx.putImageData(imgData, 0, 0);
    return tempCanvas;
  }

  // ==========================================
  // Dynamic Frames Grid Rendering
  // ==========================================
  
  function populateFramesGrid() {
    framesGrid.innerHTML = "";
    
    window.framesData.forEach(frame => {
      const card = document.createElement("div");
      card.className = "frame-card";
      card.setAttribute("data-id", frame.id);
      
      card.innerHTML = `
        <div class="frame-card-preview">
          <img src="${frame.src}" class="frame-thumbnail-img" alt="${frame.name}" style="max-width: 90%; max-height: 90%; object-fit: contain; filter: drop-shadow(0 4px 10px rgba(0,0,0,0.08));" />
          <div class="frame-badge-selected">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
        </div>
        <div class="frame-card-info">
          <h3>${frame.name}</h3>
          <p>${frame.description}</p>
        </div>
      `;
      
      card.addEventListener("click", () => selectFrame(frame.id));
      framesGrid.appendChild(card);
    });
  }

  function selectFrame(frameId) {
    state.selectedFrameId = frameId;
    
    // Highlight Card
    document.querySelectorAll(".frame-card").forEach(card => {
      if (card.getAttribute("data-id") === frameId) {
        card.classList.add("selected");
      } else {
        card.classList.remove("selected");
      }
    });

    nextTo3Btn.removeAttribute("disabled");
    
    // Smooth auto-proceed to Step 3 for quick interactive framing
    setTimeout(() => {
      goToStep(3);
    }, 250);
  }

  // ==========================================
  // Wizard Navigation Controller
  // ==========================================
  
  function goToStep(stepNum) {
    if (stepNum < 1 || stepNum > 4) return;
    
    state.activeStep = stepNum;
    
    // Toggle Section Displays
    stepSections.forEach((section, index) => {
      if (index + 1 === stepNum) {
        section.classList.add("active");
      } else {
        section.classList.remove("active");
      }
    });

    // Update Progress Header Nodes
    stepNodes.forEach((node, index) => {
      const nodeNum = index + 1;
      node.classList.remove("active", "completed");
      
      if (nodeNum === stepNum) {
        node.classList.add("active");
      } else if (nodeNum < stepNum) {
        node.classList.add("completed");
      }
    });

    // Update Progress Connection Lines
    stepConnectors.forEach((conn, index) => {
      const connNum = index + 1;
      conn.classList.remove("active");
      if (connNum < stepNum) {
        conn.classList.add("active");
      }
    });

    // Step Specific Initialization
    if (stepNum === 3) {
      // Initialize controls and viewport drawing
      const activeFrame = window.framesData.find(f => f.id === state.selectedFrameId);
      
      // Toggle custom Polaroid Caption Box
      if (activeFrame.hasText) {
        polaroidTextInputGroup.classList.remove("hidden");
        if (!state.polaroidText) {
          state.polaroidText = activeFrame.defaultText || "";
        }
        polaroidTextVal.value = state.polaroidText;
      } else {
        polaroidTextInputGroup.classList.add("hidden");
      }
      
      // Auto-fit photo inside cutout on entry
      calculateDefaultDimensions();
      renderCanvas();
    } else if (stepNum === 4) {
      // Render static download preview
      finalImgPreview.src = previewCanvas.toDataURL("image/png");
    }

    // Scroll smoothly to top of generator card on transitions (mobile-friendly)
    const cardEl = document.querySelector(".generator-card");
    cardEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ==========================================
  // File Upload Handlers (Step 1)
  // ==========================================
  
  function handleFileSelection(file) {
    if (!file) return;

    // Type Validation
    const validTypes = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
    if (!validTypes.includes(file.type)) {
      showToast("Unsupported file type. Please upload a JPG, PNG, or WEBP image.");
      return;
    }

    // Size Validation (15MB Limit)
    if (file.size > 15 * 1024 * 1024) {
      showToast("File size too large. Please select a photo smaller than 15MB.");
      return;
    }

    // Load Image Object
    const reader = new FileReader();
    canvasLoader.classList.add("active");
    
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        state.uploadedImage = img;
        state.originalFileName = file.name.substring(0, file.name.lastIndexOf('.')) || "framed_photo";
        canvasLoader.classList.remove("active");
        
        // Success: Clear coordinates and advance to frame chooser
        resetPositioning();
        goToStep(2);
      };
      img.onerror = () => {
        canvasLoader.classList.remove("active");
        showToast("Error processing photo file. Image may be corrupted.");
      };
      img.src = e.target.result;
    };
    
    reader.onerror = () => {
      canvasLoader.classList.remove("active");
      showToast("Error reading file.");
    };
    
    reader.readAsDataURL(file);
  }

  // ==========================================
  // Canvas Composition Engine (Step 3)
  // ==========================================
  
  function calculateDefaultDimensions() {
    if (!state.uploadedImage || !state.selectedFrameId) return;

    const frame = window.framesData.find(f => f.id === state.selectedFrameId);
    const cutout = frame.cutout;
    const img = state.uploadedImage;

    const scaleX = cutout.width / img.width;
    const scaleY = cutout.height / img.height;

    if (state.fitMode === "fill") {
      state.baseScale = Math.max(scaleX, scaleY);
    } else {
      state.baseScale = Math.min(scaleX, scaleY);
    }

    // Reset standard multipliers
    state.zoom = 1.0;
    state.offsetX = 0;
    state.offsetY = 0;

    // Dynamically scale pan slider ranges to match the high-res frame boundaries!
    sliderOffsetX.min = -frame.width;
    sliderOffsetX.max = frame.width;
    sliderOffsetY.min = -frame.height;
    sliderOffsetY.max = frame.height;

    updateSliderUI();
  }

  function resetPositioning() {
    state.zoom = 1.0;
    state.offsetX = 0;
    state.offsetY = 0;
    updateSliderUI();
  }

  function updateSliderUI() {
    sliderZoom.value = state.zoom;
    zoomValLabel.textContent = `${Math.round(state.zoom * 100)}%`;

    sliderOffsetX.value = state.offsetX;
    offsetXValLabel.textContent = `${Math.round(state.offsetX)}px`;

    sliderOffsetY.value = state.offsetY;
    offsetYValLabel.textContent = `${Math.round(state.offsetY)}px`;
  }

  function renderCanvas() {
    if (!state.uploadedImage || !state.selectedFrameId) return;

    const frame = window.framesData.find(f => f.id === state.selectedFrameId);
    const cutout = frame.cutout;
    const img = state.uploadedImage;

    // Match active frame's high native resolution!
    previewCanvas.width = frame.width;
    previewCanvas.height = frame.height;

    // 1. Clear background
    ctx.clearRect(0, 0, frame.width, frame.height);

    // 2. Draw User Image constrained inside Cutout Boundaries using clipping masks
    ctx.save();
    
    ctx.beginPath();
    ctx.rect(cutout.x, cutout.y, cutout.width, cutout.height);
    ctx.clip();

    // Transform parameters
    const currentScale = state.baseScale * state.zoom;
    const drawWidth = img.width * currentScale;
    const drawHeight = img.height * currentScale;

    // Calculate centered coordinate relative to transparent cutout rectangle
    const drawX = cutout.x + (cutout.width - drawWidth) / 2 + state.offsetX;
    const drawY = cutout.y + (cutout.height - drawHeight) / 2 + state.offsetY;

    // Draw user photo
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
    
    ctx.restore();

    // 3. Draw Preloaded Opaque-center removed frame canvas overlay
    const processedFrameCanvas = frameImagesCache[frame.id];
    if (processedFrameCanvas) {
      ctx.drawImage(processedFrameCanvas, 0, 0, frame.width, frame.height);
    } else {
      // Fallback: draw raw frame before transparency is ready
      const fallbackImg = new Image();
      fallbackImg.onload = () => {
        ctx.drawImage(fallbackImg, 0, 0, frame.width, frame.height);
      };
      fallbackImg.src = frame.src;
    }
  }

  // ==========================================
  // Drag & Pan Controls (Step 3 Canvas Viewport)
  // ==========================================
  
  function handlePointerDown(e) {
    if (state.activeStep !== 3) return;

    state.isDragging = true;
    state.dragStart.x = e.clientX;
    state.dragStart.y = e.clientY;
    state.imageOffsetStart.x = state.offsetX;
    state.imageOffsetStart.y = state.offsetY;

    previewViewport.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e) {
    if (!state.isDragging) return;

    const dx = e.clientX - state.dragStart.x;
    const dy = e.clientY - state.dragStart.y;

    // Map screen pixel translation directly onto internal high-res coordinates (frame.width x frame.height)
    const frame = window.framesData.find(f => f.id === state.selectedFrameId);
    const boundingBox = previewCanvas.getBoundingClientRect();
    const mapScaleX = frame.width / boundingBox.width;
    const mapScaleY = frame.height / boundingBox.height;

    state.offsetX = state.imageOffsetStart.x + dx * mapScaleX;
    state.offsetY = state.imageOffsetStart.y + dy * mapScaleY;

    // Clamp or let users pan freely? Free panning provides better UX for extreme crops.
    // Update Slider indicators
    updateSliderUI();
    renderCanvas();
  }

  function handlePointerUp(e) {
    if (!state.isDragging) return;
    state.isDragging = false;
    previewViewport.releasePointerCapture(e.pointerId);
  }

  // ==========================================
  // Download Downloader Engine (Step 4)
  // ==========================================
  
  function triggerImageDownload() {
    canvasLoader.classList.add("active");
    
    setTimeout(() => {
      try {
        const dataUrl = previewCanvas.toDataURL("image/png");
        
        // Programmatic click download anchor link
        const anchor = document.createElement("a");
        anchor.href = dataUrl;
        anchor.download = `framed_${state.originalFileName}.png`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        
        canvasLoader.classList.remove("active");
        
        // Success Celebratory Modal Launch
        showSuccessModal();
      } catch (err) {
        canvasLoader.classList.remove("active");
        console.error("Canvas export failed: ", err);
        showToast("Unable to download image. Client canvas has been dirtied.");
      }
    }, 400); // Small delay to show spinner feels professional
  }

  // ==========================================
  // Popups & Modal Controllers
  // ==========================================
  
  function showToast(text) {
    errorMessage.textContent = text;
    errorToast.classList.add("active");
    
    // Auto clear after 4s
    setTimeout(() => {
      errorToast.classList.remove("active");
    }, 4000);
  }

  function showSuccessModal() {
    thankYouModal.classList.add("active");
  }

  function closeSuccessModal() {
    thankYouModal.classList.remove("active");
  }

  function resetToDefault() {
    closeSuccessModal();
    state.uploadedImage = null;
    state.selectedFrameId = null;
    state.polaroidText = "";
    nextTo3Btn.setAttribute("disabled", "true");
    
    // Clear grids
    document.querySelectorAll(".frame-card").forEach(c => c.classList.remove("selected"));
    
    // Reset file picker
    fileInput.value = "";
    
    goToStep(1);
  }

  // ==========================================
  // Event Bindings
  // ==========================================
  
  function setupEventListeners() {
    // Toast Alert
    closeToast.addEventListener("click", () => errorToast.classList.remove("active"));

    // Step 1 Trigger Pickers
    browseBtn.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) {
        handleFileSelection(e.target.files[0]);
      }
    });

    // Step 1 Drag Drop listeners
    ["dragenter", "dragover"].forEach(eventName => {
      dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropZone.classList.add("dragover");
      }, false);
    });

    ["dragleave", "drop"].forEach(eventName => {
      dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragover");
      }, false);
    });

    dropZone.addEventListener("drop", (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files && files[0]) {
        handleFileSelection(files[0]);
      }
    });

    // Step 2 Buttons
    backTo1Btn.addEventListener("click", () => goToStep(1));
    nextTo3Btn.addEventListener("click", () => goToStep(3));

    // Step 3 Interactive sliders & buttons
    sliderZoom.addEventListener("input", (e) => {
      state.zoom = parseFloat(e.target.value);
      zoomValLabel.textContent = `${Math.round(state.zoom * 100)}%`;
      renderCanvas();
    });

    sliderOffsetX.addEventListener("input", (e) => {
      state.offsetX = parseInt(e.target.value);
      offsetXValLabel.textContent = `${state.offsetX}px`;
      renderCanvas();
    });

    sliderOffsetY.addEventListener("input", (e) => {
      state.offsetY = parseInt(e.target.value);
      offsetYValLabel.textContent = `${state.offsetY}px`;
      renderCanvas();
    });

    polaroidTextVal.addEventListener("input", (e) => {
      state.polaroidText = e.target.value;
      renderCanvas();
    });

    btnFill.addEventListener("click", () => {
      state.fitMode = "fill";
      btnFill.classList.add("active");
      btnFit.classList.remove("active");
      calculateDefaultDimensions();
      renderCanvas();
    });

    btnFit.addEventListener("click", () => {
      state.fitMode = "fit";
      btnFit.classList.add("active");
      btnFill.classList.remove("active");
      calculateDefaultDimensions();
      renderCanvas();
    });

    btnResetPos.addEventListener("click", () => {
      resetPositioning();
      renderCanvas();
    });

    // Panning canvas drag triggers
    previewViewport.addEventListener("pointerdown", handlePointerDown);
    previewViewport.addEventListener("pointermove", handlePointerMove);
    previewViewport.addEventListener("pointerup", handlePointerUp);
    previewViewport.addEventListener("pointercancel", handlePointerUp);

    backTo2Btn.addEventListener("click", () => goToStep(2));
    btnGoToDownload.addEventListener("click", () => goToStep(4));

    // Step 4 Buttons
    backTo3Btn.addEventListener("click", () => goToStep(3));
    downloadBtn.addEventListener("click", triggerImageDownload);
    startOverBtn.addEventListener("click", resetToDefault);

    // Modal Close
    closeModalBtn.addEventListener("click", closeSuccessModal);
    
    // Click outside modal clears it
    thankYouModal.addEventListener("click", (e) => {
      if (e.target === thankYouModal) {
        closeSuccessModal();
      }
    });
  }

  // Launch Core Engine
  init();
});
