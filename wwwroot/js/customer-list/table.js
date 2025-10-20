function renderTable(data) {
  console.log(`🔍 renderTable called with ${data?.length || 0} items`);
  const tbody = $("#customer-list-body");
  const thead = $("#customerTable thead");

  tbody.empty();
  generateTableHeader();

  if (!data || data.length === 0) {
    console.log("🔍 No data to render, showing empty state");
    const colspan = CustomerListState.visibleColumns.length + 1;
    tbody.append(`
            <tr>
                <td colspan="${colspan}" class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <p>Không tìm thấy khách hàng nào</p>
                </td>
            </tr>
        `);
    return;
  }

  console.log(`🔍 Rendering ${data.length} customers`);
  data.forEach((customer, index) => {
    const row = generateTableRow(customer, index);
    tbody.append(row);
  });
  cacheOriginalOrder();
}

function generateTableHeader() {
  const thead = $("#customerTable thead");
  thead.empty();

  let headerRow = '<tr><th style="width:60px;" class="text-center">#</th>';

  CustomerListState.visibleColumns.forEach((columnKey) => {
    const column = CustomerListState.availableColumns[columnKey];
    const filterIcon = column.filterable
      ? `<i class="fas fa-filter filter-icon" data-column="${columnKey}" style="cursor:pointer;"></i>`
      : "";

    headerRow += `
            <th class="sortable" data-sort="${columnKey}">
                <i class="fa-solid ${column.icon} me-1"></i>${column.label}
                ${filterIcon}
            </th>
        `;
  });

  headerRow += "</tr>";
  thead.append(headerRow);

  bindDynamicFilterEvents();
}

function generateTableRow(customer, index) {
  console.log(`🔍 generateTableRow: customer ${index}`, customer);
  let row = `<tr><td class="text-center text-muted fw-semibold">${
    index + 1
  }</td>`;

  CustomerListState.visibleColumns.forEach((columnKey) => {
    const value = getCustomerFieldValue(customer, columnKey);
    const displayValue = formatFieldValue(value, columnKey, customer);

    row += `<td>${displayValue}</td>`;
  });

  row += "</tr>";
  return row;
}

function getCustomerFieldValue(customer, fieldKey) {
  switch (fieldKey) {
    case "name":
      return customer.name || "";
    case "code":
      return customer.code || "";
    case "phone":
      return customer.phone || "";
    case "email":
      return customer.email || "";
    case "customerSource":
      return customer.customerSource || "";
    case "customerGroup":
      return customer.customerGroup || "";
    case "gender":
      return customer.gender || "";
    case "city":
      return customer.city || "";
    case "district":
      return customer.district || "";
    case "caringStaffCode":
      return customer.caringStaffCode || "";
    case "staffCode":
      return customer.staffCode || "";
    case "createdDate":
      return customer.createdDate;
    case "firstPaid":
      return customer.dateOf?.firstPaid;
    case "lastCheckin":
      return customer.dateOf?.lastCheckin;
    case "lastTreatment":
      return customer.dateOf?.lastTreatment;
    default:
      return "";
  }
}

function formatFieldValue(value, fieldKey, customer = null) {
  try {
    console.log(`🔍 formatFieldValue: ${fieldKey} = ${value}`);

    if (!value) return '<span class="text-muted">-</span>';

    const column = CustomerListState.availableColumns[fieldKey];

    if (column.type === "date") {
      if (value instanceof Date || typeof value === "string") {
        const date = new Date(value);
        return CustomerListUtils.fmt(date);
      }
      return '<span class="text-muted">-</span>';
    }

    if (fieldKey === "customerSource") {
      return `<span class="source-badge">${value}</span>`;
    }

    if (fieldKey === "name") {
      const initial = value.charAt(0).toUpperCase();
      return `
                <div class="customer-info">
                    <div class="avatar">${initial}</div>
                    <div class="customer-details">
                        <div class="customer-name">${value}</div>
                        <div class="customer-code">${customer?.id || ""}</div>
                    </div>
                </div>
            `;
    }

    return value;
  } catch (error) {
    console.error(`❌ Error in formatFieldValue for ${fieldKey}:`, error);
    return '<span class="text-muted">-</span>';
  }
}

function populateColumnManager() {
  const availableContainer = $("#available-columns");
  const visibleContainer = $("#visible-columns");

  availableContainer.empty();
  visibleContainer.empty();

  Object.keys(CustomerListState.availableColumns).forEach((key) => {
    const column = CustomerListState.availableColumns[key];
    const isVisible = CustomerListState.visibleColumns.includes(key);

    const item = $(`
            <div class="column-item ${
              isVisible ? "visible" : ""
            }" data-column="${key}">
                <i class="fa-solid ${column.icon}"></i>
                <span class="column-label">${column.label}</span>
                <span class="column-type">${column.type}</span>
                ${
                  column.filterable
                    ? '<span class="filterable-badge">Filter</span>'
                    : ""
                }
            </div>
        `);

    if (isVisible) {
      visibleContainer.append(item);
    } else {
      availableContainer.append(item);
    }
  });
}

function toggleColumn(columnKey) {
  const index = CustomerListState.visibleColumns.indexOf(columnKey);
  if (index > -1) {
    CustomerListState.visibleColumns.splice(index, 1);
  } else {
    CustomerListState.visibleColumns.push(columnKey);
  }
  populateColumnManager();
}

function initCustomerTable() {
  let sortState = "none";
  $(document).on("click", ".sortable", function () {
    const $icon = $(this).find(".sort-icon");
    const $rows = $("#customer-list-body tr").toArray();
    if (sortState === "none") sortState = "asc";
    else if (sortState === "asc") sortState = "desc";
    else sortState = "none";
    $(".sort-icon").removeClass("fa-sort-up fa-sort-down").addClass("fa-sort");
    if (sortState === "asc") {
      $icon.removeClass("fa-sort fa-sort-down").addClass("fa-sort-up");
      $rows.sort((a, b) => {
        const nameA = $(a).find(".customer-name").text().toLowerCase();
        const nameB = $(b).find(".customer-name").text().toLowerCase();
        return nameA.localeCompare(nameB, "vi");
      });
      $("#customer-list-body").append($rows);
    } else if (sortState === "desc") {
      $icon.removeClass("fa-sort fa-sort-up").addClass("fa-sort-down");
      $rows.sort((a, b) => {
        const nameA = $(a).find(".customer-name").text().toLowerCase();
        const nameB = $(b).find(".customer-name").text().toLowerCase();
        return nameB.localeCompare(nameA, "vi");
      });
      $("#customer-list-body").append($rows);
    } else {
      $icon.removeClass("fa-sort-up fa-sort-down").addClass("fa-sort");
      if (
        CustomerListState.originalOrder &&
        CustomerListState.originalOrder.length > 0
      ) {
        $("#customer-list-body")
          .empty()
          .append(CustomerListState.originalOrder);
      }
    }
  });
}

function cacheOriginalOrder() {
  CustomerListState.originalOrder = $("#customer-list-body tr").toArray();
}

window.CustomerListTable = {
  renderTable,
  generateTableHeader,
  generateTableRow,
  getCustomerFieldValue,
  formatFieldValue,
  populateColumnManager,
  toggleColumn,
  initCustomerTable,
  cacheOriginalOrder,
};
