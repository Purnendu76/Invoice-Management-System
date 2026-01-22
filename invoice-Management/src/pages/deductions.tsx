import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { Table, Loader, Title, Text, Group, TextInput, Button, Badge, Pagination, MultiSelect, Checkbox, Select, Stack, LoadingOverlay } from "@mantine/core";
// Status color mapping (same as dashboard)
const statusHexColors = {
  Paid: "#20c997",
  "Under process": "#228be6",
  Cancelled: "#fa5252",
  "Credit Note Issued": "#FFBF00",
};
import Cookies from "js-cookie";
import { IconSearch, IconArrowLeft, IconDownload } from "@tabler/icons-react";
import DashboardFilters from "../components/DashboardFilters";
import * as XLSX from "xlsx";
import { notifySuccess, notifyError } from "../lib/utils/notify";

// Utility function to format date as '12 April 2025'
function formatDateToLong(dateInput: string | null | undefined | Date): string {
  if (!dateInput) return "-";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "-";
  const day = date.getDate();
  const month = date.toLocaleString("en-US", { month: "long" });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

function useQuery() {
  return new URLSearchParams(useLocation().search);
}

const deductionFieldMap = {
  "TDS": "tds",
  "BOCW": "bocw",
  "Retention": "retention",
  "GST Withheld": "gstWithheld",
  "GST TDS": "gstTds",
  "Low Depth Deduction": "lowDepthDeduction",
  "LD": "ld",
  "SLA Penalty": "slaPenalty",
  "Penalty": "penalty",
  "Other Deduction": "otherDeduction",
};

const billCategoryOptions = ['', 'Service', 'Supply', 'ROW', 'AMC', 'Restoration Service', 'Restoration Supply', 'Restoration Row', 'Spares', 'Training'];

export default function DeductionsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const query = useQuery();
  // Multi-select support: parse 'type' as comma-separated or default to ['TDS']
  const typeParam = query.get("type");
  const deductionTypes = useMemo(() => typeParam ? typeParam.split(',').filter(Boolean) : ["TDS"], [typeParam]);
  
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const status = query.get("status");
  const [statusFilter, setStatusFilter] = useState<string[]>(status && status !== 'all' ? [status] : ['all']);

  // Read dashboard filters from query params
  const project = query.get("project") || "all";
  const [projectFilter, setProjectFilter] = useState(project === 'all' ? 'All Projects' : project);

  const state = query.get("state");
  const [stateFilter, setStateFilter] = useState(state && state !== 'all' ? state : 'All States');

  const [billCategoryFilter, setBillCategoryFilter] = useState(query.get("billCategory") || "");
  
  const financialYear = query.get("financialYear") || "all";
  const [financialYearFilter, setFinancialYearFilter] = useState(financialYear);
  
  const dateRangeStr = query.get("dateRange") || ""; // format: start,end (ISO)

  const initialDateRange: [Date | null, Date | null] = useMemo(() => {
    if (dateRangeStr) {
      const parts = dateRangeStr.split(",");
      if (parts.length === 2) {
        const start = new Date(parts[0]);
        const end = new Date(parts[1]);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
          return [start, end];
        }
      }
    }
    return [null, null];
  }, [dateRangeStr]);

  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>(initialDateRange);

  // Status List (consistent with other pages)
  const statusOptionsList = [
      { value: 'all', label: 'Status' },
      { value: 'Paid', label: 'Paid' },
      { value: 'Under process', label: 'Under process' },
      { value: 'Credit Note Issued', label: 'Credit Note Issued' },
      { value: 'Cancelled', label: 'Cancelled' },
  ];

  const handleClearFilters = () => {
      setProjectFilter('All Projects');
      setStateFilter('All States');
      setFinancialYearFilter('all');
      setStatusFilter(['all']);
      setBillCategoryFilter('');
      setDateRange([null, null]);
  };

  const isFilterActive = useMemo(() => {
      return (
          projectFilter !== 'All Projects' ||
          stateFilter !== 'All States' ||
          financialYearFilter !== 'all' ||
          (statusFilter.length > 0 && statusFilter[0] !== 'all') ||
          (dateRange[0] !== null)
      );
  }, [projectFilter, stateFilter, financialYearFilter, statusFilter, dateRange]);

  // Financial year options (should match dashboard)
  function getFinancialYearOptions(currentYear = 2025, count = 5) {
    const options = [
      { value: 'all', label: 'Select Financial Year', range: null },
    ];
    for (let i = 0; i < count; i++) {
      const startYear = currentYear - i;
      const endYear = startYear + 1;
      const label = `FY ${startYear}-${String(endYear).slice(-2)}`;
      const range = [
        new Date(`${startYear}-04-01T00:00:00.000Z`),
        new Date(`${endYear}-03-31T23:59:59.999Z`)
      ];
      options.push({ value: `${startYear}-${endYear}`, label, range });
    }
    return options;
  }
  const financialYearOptions = getFinancialYearOptions(2025, 5);

  useEffect(() => {
    const fetchInvoices = async () => {
      setLoading(true);
      try {
        const token = Cookies.get("token");
        const res = await axios.get("/api/v1/invoices", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        setInvoices(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        setInvoices([]);
      } finally {
        setLoading(false);
      }
    };
    fetchInvoices();
    fetchInvoices();
  }, []);

  // Project options
  const projectOptions = useMemo(() => {
    const projects = Array.from(
      new Set(
        invoices.flatMap((inv) =>
          Array.isArray(inv.project)
            ? inv.project
            : inv.project
            ? [inv.project]
            : []
        )
      )
    )
      .filter((p) => p && p !== 'all' && p !== 'All Projects')
      .map((p) => ({ value: p as string, label: p as string }));
    return [
      { value: 'all', label: 'All Projects' },
      ...projects
    ];
  }, [invoices]);

  // State options
  const stateOptions = useMemo(() => {
    const states = Array.from(
      new Set(
        invoices.flatMap((inv) =>
          Array.isArray(inv.state)
            ? inv.state
            : inv.state
            ? [inv.state]
            : []
        )
      )
    )
      .filter((s) => s && s !== 'all' && s !== 'All States')
      .map((s) => ({ value: s as string, label: s as string }));
    return [
      { value: 'all', label: 'All States' },
      ...states
    ];
  }, [invoices]);


  // Apply dashboard filters to invoices
  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      // 0. Filter by Deduction Types (Any selected type > 0)
      const hasDeduction = deductionTypes.some(type => {
         const f = deductionFieldMap[type as keyof typeof deductionFieldMap];
         return f && Number(inv[f] || 0) > 0;
      });
      if (!hasDeduction) return false;
      // Project filter (from filter UI)
      if (projectFilter && projectFilter !== 'all' && projectFilter !== 'All Projects' && inv.project !== projectFilter) return false;
      // Status filter (from filter UI)
      if (statusFilter && statusFilter.length > 0 && statusFilter[0] !== 'all') {
         if (!statusFilter.includes(String(inv.status || '').trim())) return false;
      }
      // State filter (from filter UI)
      if (stateFilter && stateFilter !== 'all' && stateFilter !== 'All States' && inv.state !== stateFilter) return false;
      // Bill Category (from filter UI)
      if (billCategoryFilter && inv.mybillCategory !== billCategoryFilter) return false;
      // Financial year filter
      if (financialYearFilter && financialYearFilter !== 'all') {
        const fy = financialYearOptions.find(opt => opt.value === financialYearFilter);
        if (fy && fy.range) {
          const range = fy.range as Date[];
          const invDate = inv.invoiceDate ? new Date(inv.invoiceDate).getTime() : null;
          if (!invDate || isNaN(invDate)) return false;
          if (invDate < range[0].getTime() || invDate > range[1].getTime()) return false;
        }
      }
      // Date range filter (overrides financial year if set)
      if (dateRange[0] && dateRange[1]) {
        const invDate = inv.invoiceDate ? new Date(inv.invoiceDate).getTime() : null;
        if (!invDate || isNaN(invDate)) return false;
        const start = new Date(dateRange[0]);
        start.setHours(0,0,0,0);
        const end = new Date(dateRange[1]);
        end.setHours(23,59,59,999);
        if (invDate < start.getTime() || invDate > end.getTime()) return false;
      }
      // Search filter
      if (search && !String(inv.invoiceNumber || '').toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [invoices, deductionTypes, projectFilter, stateFilter, billCategoryFilter, financialYearFilter, dateRange, statusFilter, search, financialYearOptions]);

  const handleExport = () => {
    try {
      const exportData = (filtered || []).map((inv) => ({
        "Project": Array.isArray(inv.project) ? inv.project.join(", ") : inv.project ?? "",
        "Mode of Project": inv.modeOfProject ?? "",
        "State": inv.state ?? "",
        "MyBill Category": inv.mybillCategory ?? "",
        "Milestone": inv.milestone ?? "",
        "Invoice Number": inv.invoiceNumber ?? "",
        "Invoice Date": inv.invoiceDate ? formatDateToLong(inv.invoiceDate) : "",
        "Submission Date": inv.submissionDate ? formatDateToLong(inv.submissionDate) : "",
        "Invoice Basic Amount": inv.invoiceBasicAmount ?? 0,
        "GST Percentage": inv.gstPercentage ?? "",
        "Invoice GST Amount": inv.invoiceGstAmount ?? 0,
        "Total Amount": inv.totalAmount ?? 0,
        "Passed Amount By Client": inv.passedAmountByClient ?? 0,
        "Retention": inv.retention ?? 0,
        "GST Withheld": inv.gstWithheld ?? 0,
        "TDS": inv.tds ?? 0,
        "GST TDS": inv.gstTds ?? 0,
        "BOCW": inv.bocw ?? 0,
        "Low Depth Deduction": inv.lowDepthDeduction ?? 0,
        "LD": inv.ld ?? 0,
        "SLA Penalty": inv.slaPenalty ?? 0,
        "Penalty": inv.penalty ?? 0,
        "Other Deduction": inv.otherDeduction ?? 0,
        "Total Deduction": inv.totalDeduction ?? 0,
        "Net Payable": inv.netPayable ?? 0,
        "Status": inv.status ?? "",
        "Amount Paid By Client": inv.amountPaidByClient ?? 0,
        "Payment Date": inv.paymentDate ? formatDateToLong(inv.paymentDate) : "",
        "Balance": inv.balance ?? 0,
        "Remarks": inv.remarks ?? "",
        "Invoice Copy Path": inv.invoice_copy_path ?? "",
        "Proof Of Submission Path": inv.proof_of_submission_path ?? "",
        "Supporting Docs Path": inv.supporting_docs_path ?? "",
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Invoices");
      const filename = `deductions_invoices_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(wb, filename);
      notifySuccess(`Exported ${exportData.length} invoice(s)`);
    } catch (error) {
      console.error("Export failed", error);
      notifyError("Failed to export invoices");
    }
  };

  // --- Pagination ---
  const [activePage, setPage] = useState(1);
  const itemsPerPage = 30;

  useEffect(() => {
    setPage(1);
  }, [projectFilter, stateFilter, financialYearFilter, statusFilter, dateRange, search, billCategoryFilter]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginatedInvoices = filtered.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage);

  const handleDeductionTypeChange = (val: string[]) => {
    const params = new URLSearchParams(location.search);
    if (val.length > 0) {
        params.set("type", val.join(','));
    } else {
        params.delete("type");
    }
    navigate(`${location.pathname}?${params.toString()}`);
  };


  const renderMultiSelectOption = ({ option, checked }: { option: any; checked?: boolean }) => (
    <Group flex="1" gap="xs">
      <Checkbox checked={checked} readOnly tabIndex={-1} style={{ pointerEvents: 'none' }} size="sm" />
      <Text size="sm">{option.label}</Text>
    </Group>
  );

  return (
    <Stack>
      <LoadingOverlay visible={loading} />
      {/* Header Section */}
      <Group justify="space-between" align="flex-start" mb="md">
        <Stack gap="xs">
          <Group gap="xs">
           <Stack gap="xs">
              <Title order={2}>Deductions</Title>
              
            </Stack>
          </Group>
          <Text c="dimmed" size="sm">
            View and track deductions across invoices. Use filters to analyze specific deduction types.
          </Text>
          <Text size="sm" c="dimmed" fw={500}>
                  Number of invoices available : {filtered.length}
              </Text>
        </Stack>
        <Button
          variant="light"
          color="gray"
          leftSection={<IconArrowLeft size={18} />}
          onClick={() => navigate('/dashboard-2')}
        >
          Back to Dashboard
        </Button>
      </Group>
      {/* Filter UI (like Overdue page) */}
      <Group gap="sm" mb="md">
        <TextInput
          placeholder="Search invoice number..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          style={{ width: "200px" }}
        />
        <MultiSelect 
            data={Object.keys(deductionFieldMap).map(key => ({ value: key, label: key }))}
            value={deductionTypes}
            onChange={handleDeductionTypeChange}
            searchable
            clearable={deductionTypes.length > 1}

            placeholder={deductionTypes.length > 0 ? "" : "Select deductions"}
            w={250}
            renderOption={renderMultiSelectOption}
            hidePickedOptions={false}
            styles={{ pill: { display: 'none' }, input: { paddingLeft: deductionTypes.length > 0 ? 100 : 10 } }}
            leftSection={deductionTypes.length > 0 ? (
                <Badge variant="transparent" color="gray" size="sm" pl={0}>
                   {deductionTypes.length} Selected
                </Badge>
            ) : null}
            leftSectionWidth={deductionTypes.length > 0 ? 100 : 0}
            leftSectionPointerEvents="none"
        />
        <Select
            data={billCategoryOptions.map(opt => ({ value: opt, label: opt || 'All Categories' }))}
            value={billCategoryFilter}
            onChange={(val) => setBillCategoryFilter(val || '')}
            placeholder="Bill Category"
            w={150}
            clearable
        />
        <DashboardFilters
          project={projectFilter}
          setProject={setProjectFilter}
          projectOptions={projectOptions.map(p => p.label)}
          state={stateFilter}
          setState={setStateFilter}
          stateOptions={stateOptions.map(s => s.label)}
          financialYear={financialYearFilter}
          setFinancialYear={setFinancialYearFilter}
          financialYearOptions={financialYearOptions}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          statusOptionsList={statusOptionsList}
          dateRange={dateRange}
          setDateRange={setDateRange}
          isFilterActive={isFilterActive}
          onClearFilters={handleClearFilters}
          noWrap
        />
        <Button variant="outline" onClick={handleExport} leftSection={<IconDownload size={14} />}>
            Export
        </Button>
      </Group>
      {loading ? (
        <Loader />
      ) : filtered.length === 0 ? (
        <Text>No invoices found with selected deductions.</Text>
      ) : (
        <>
        <Table striped highlightOnHover withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Invoice No.</Table.Th>
              <Table.Th>Project</Table.Th>
              <Table.Th>State</Table.Th>
              <Table.Th>Invoice Date</Table.Th>
              {deductionTypes.map(type => (
                 <Table.Th key={type}>{type} (₹)</Table.Th>
              ))}
              <Table.Th>Status</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {paginatedInvoices.map(inv => (
              <Table.Tr key={inv.id}>
                <Table.Td>
                    {inv.invoiceNumber ? 
                      (
                        <Link
                          to={`/admin-invoice/${encodeURIComponent(inv.id || "")}`}
                          style={{ color: "#1c7ed6", textDecoration: "none", cursor: "pointer" }}
                        >
                          {inv.invoiceNumber}
                        </Link>
                      ) 
                      : "-"
                    }
                </Table.Td>
                <Table.Td>{inv.project || "-"}</Table.Td>
                <Table.Td>{inv.state || "-"}</Table.Td>
                <Table.Td>{inv.invoiceDate ? (() => {
                  const d = typeof inv.invoiceDate === 'string' ? new Date(inv.invoiceDate) : inv.invoiceDate;
                  if (isNaN(d.getTime())) return "-";
                  const day = d.getDate();
                  const month = d.toLocaleString('en-US', { month: 'long' });
                  const year = d.getFullYear();
                  return `${day} ${month} ${year}`;
                })() : "-"}</Table.Td>
                
                {deductionTypes.map(type => {
                    const f = deductionFieldMap[type as keyof typeof deductionFieldMap];
                    return (
                        <Table.Td key={type}>₹{Number(inv[f] || 0).toFixed(2)}</Table.Td>
                    );
                })}
                
                <Table.Td>
                  <Badge
                    color={
                      (statusHexColors as any)[inv.status] || "gray"
                    }
                  >
                    {inv.status || "-"}
                  </Badge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
            <Group justify="center" mt="md" pb="md">
          <Pagination total={totalPages} value={activePage} onChange={setPage} />
        </Group>
      </>
      )}
    </Stack>
  );
}