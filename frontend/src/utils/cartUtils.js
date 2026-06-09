export function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function removeDuplicateUnits(options) {
  const seen = new Set();
  return options.filter(opt => {
    const key = opt.unit.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function getUnitOptions(specification, baseUnit, basePrice) {
  const options = [{
    unit: baseUnit || "Sản phẩm",
    conversion: 1,
    price: basePrice
  }];

  if (!specification) return options;

  const spec = specification.toLowerCase();
  
  const hopViVienMatch = spec.match(/hộp\s+(\d+)\s+vỉ\s*x?\s*(\d+)\s+viên/);
  if (hopViVienMatch) {
    const numVi = parseInt(hopViVienMatch[1], 10);
    const numVienPerVi = parseInt(hopViVienMatch[2], 10);
    const numVienPerHop = numVi * numVienPerVi;
    options.push({
      unit: "Vỉ",
      conversion: numVienPerVi,
      price: basePrice * numVienPerVi
    });
    options.push({
      unit: "Hộp",
      conversion: numVienPerHop,
      price: basePrice * numVienPerHop
    });
    return removeDuplicateUnits(options);
  }

  const hopViGoiMatch = spec.match(/hộp\s+(\d+)\s+vỉ\s*x?\s*(\d+)\s+gói/);
  if (hopViGoiMatch) {
    const numVi = parseInt(hopViGoiMatch[1], 10);
    const numGoiPerVi = parseInt(hopViGoiMatch[2], 10);
    const numGoiPerHop = numVi * numGoiPerVi;
    options.push({
      unit: "Vỉ",
      conversion: numGoiPerVi,
      price: basePrice * numGoiPerVi
    });
    options.push({
      unit: "Hộp",
      conversion: numGoiPerHop,
      price: basePrice * numGoiPerHop
    });
    return removeDuplicateUnits(options);
  }

  const hopChaiVienMatch = spec.match(/hộp\s+(\d+)\s+(lọ|chai|túi|ống)\s*x?\s*(\d+)\s+viên/);
  if (hopChaiVienMatch) {
    const type = capitalize(hopChaiVienMatch[2]);
    const numChai = parseInt(hopChaiVienMatch[1], 10);
    const numVienPerChai = parseInt(hopChaiVienMatch[3], 10);
    const numVienPerHop = numChai * numVienPerChai;
    options.push({
      unit: type,
      conversion: numVienPerChai,
      price: basePrice * numVienPerChai
    });
    options.push({
      unit: "Hộp",
      conversion: numVienPerHop,
      price: basePrice * numVienPerHop
    });
    return removeDuplicateUnits(options);
  }

  const hopViMatch = spec.match(/hộp\s+(\d+)\s+vỉ/);
  if (hopViMatch) {
    const numVi = parseInt(hopViMatch[1], 10);
    options.push({
      unit: "Hộp",
      conversion: numVi,
      price: basePrice * numVi
    });
    return removeDuplicateUnits(options);
  }

  const hopVienMatch = spec.match(/hộp\s+(\d+)\s+(viên|gói|ống|cái|tuýp|lọ|chai|túi|miếng)/);
  if (hopVienMatch) {
    const num = parseInt(hopVienMatch[1], 10);
    options.push({
      unit: "Hộp",
      conversion: num,
      price: basePrice * num
    });
    return removeDuplicateUnits(options);
  }

  const tuypVienMatch = spec.match(/(tuýp|chai|lọ|ống)\s+(\d+)\s+(viên|gói)/);
  if (tuypVienMatch) {
    const containerType = capitalize(tuypVienMatch[1]);
    const num = parseInt(tuypVienMatch[2], 10);
    options.push({
      unit: containerType,
      conversion: num,
      price: basePrice * num
    });
    return removeDuplicateUnits(options);
  }

  const hopChaiMatch = spec.match(/hộp\s+(\d+)\s+(lọ|chai|tuýp|ống|gói)/);
  if (hopChaiMatch) {
    const type = capitalize(hopChaiMatch[2]);
    const numChai = parseInt(hopChaiMatch[1], 10);
    options.push({
      unit: "Hộp",
      conversion: numChai,
      price: basePrice * numChai
    });
    return removeDuplicateUnits(options);
  }

  const chaiVienMatch = spec.match(/(chai|lọ)\s+(\d+)\s+viên/);
  if (chaiVienMatch) {
    const numVien = parseInt(chaiVienMatch[2], 10);
    const type = capitalize(chaiVienMatch[1]);
    options.push({
      unit: type,
      conversion: numVien,
      price: basePrice * numVien
    });
    return removeDuplicateUnits(options);
  }

  return removeDuplicateUnits(options);
}

export function calculateCartTotals(cart) {
  return cart.reduce((sum, item) => {
    const price = item.customPrice !== undefined ? item.customPrice : (item.selectedUnit?.price || item.GiaBan);
    return sum + (price * item.quantity);
  }, 0);
}
