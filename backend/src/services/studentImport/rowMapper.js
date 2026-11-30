function cleanCellValue(value) {
  
  if (value === null || value === undefined) {
    return "";
  }

  if (
    typeof value === "object" &&
    !(value instanceof Date) &&
    Object.prototype.hasOwnProperty.call(value, "result")
  ) {
    value = value.result;
  }

  if (typeof value === "string") {
    return value.trim();
  }

  return value;
}

function mapRow(row, columnIndexes) {
  const student = {};

  for (const [property, index] of Object.entries(columnIndexes)) {
    const value = cleanCellValue(row[index]);

    if (
      ["studentMobile", "parentMobile"].includes(property) &&
      value !== ""
    ) {
      student[property] = String(value);
    } else {
      student[property] = value;
    }
  }

  if (!Object.prototype.hasOwnProperty.call(columnIndexes, "gender")) {
    student.gender = null;
  }

  return student;
}

module.exports = {
  cleanCellValue,
  mapRow,
};  