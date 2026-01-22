import { useEffect, useState, useMemo } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import {
  Title,
  Table,
  Badge,
  Button,
  Group,
  Text,
  LoadingOverlay,
  Stack,
  TextInput,
  ActionIcon,
  // Select, // Removing Select
  ScrollArea,
  Pagination, // Add Pagination
} from "@mantine/core";
import { IconArrowLeft, IconSearch, IconDownload } from "@tabler/icons-react";
import axios from "axios";
import Cookies from "js-cookie";
import { notifyError, notifySuccess } from "../lib/utils/notify";
import * as XLSX from "xlsx";
import DashboardFilters from "../components/DashboardFilters"; // Import DashboardFilters
import type { Invoice } from "@/interface/Invoice"; // Import Invoice type

function formatDateToLong(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "-";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "-";
  const day = date.getDate();
  const month = date.toLocaleString("en-US", { month: "long" });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

const formatMoney = (val: number | null | undefined): string => {
  const n = Number(val ?? 0);
  if (isNaN(n) || n <= 0) return "0.00";
  return n.toFixed(2);
};

export default function Overdue() {
  const [searchParams, setSearchParams] = useSearchParams(); // Use setSearchParams
  const navigate = useNavigate();

  // Query param defaults
  const projectParam = searchParams.get("project") || "all";
  const stateParam = searchParams.get("state") || "all";
  const financialYearParam = searchParams.get("financialYear") || "all";
  const statusParam = searchParams.get("status") || "Under process"; // Default to Under process for Overdue? Or allow URL to override.
  const dateRangeParam = searchParams.get("dateRange");

  const [invoices, setInvoices] = useState<Invoice[]>([]); // Use Invoice type
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Filter States
  const [project, setProject] = useState(projectParam === 'all' ? 'All Projects' : projectParam);
  const [state, setState] = useState(stateParam === 'all' ? 'All States' : stateParam);
  const [financialYear, setFinancialYear] = useState(financialYearParam);
  const [statusFilter, setStatusFilter] = useState<string[]>(statusParam ? [statusParam] : ['all']);
  const dateType = searchParams.get("date") || "invoiceDate";
  
  // Date Range State
  const initialDateRange: [Date | null, Date | null] = useMemo(() => {
    if (dateRangeParam) {
      const parts = dateRangeParam.split(",");
      if (parts.length === 2) {
        return [new Date(parts[0]), new Date(parts[1])];
      }
    }
    return [null, null];
  }, [dateRangeParam]);
  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>(initialDateRange);

  // Derive Options
  const projectOptions = useMemo(() => {
    const uniqueProjects = Array.from(new Set(invoices.flatMap(inv => Array.isArray(inv.project) ? inv.project : inv.project ? [inv.project] : []).filter(Boolean)));
    return ['All Projects', ...uniqueProjects]; // Simple string array for DashboardFilters
  }, [invoices]);

  const stateOptions = useMemo(() => {
    const uniqueStates = Array.from(new Set(invoices.map(inv => inv.state).filter(Boolean)));
    return ['All States', ...uniqueStates];
  }, [invoices]);
  
  // Status Options
  const statusOptionsList = [
    { value: 'all', label: 'All Statuses' },
    { value: 'Paid', label: 'Paid' },
    { value: 'Under process', label: 'Under process' },
    { value: 'Cancelled', label: 'Cancelled' },
     { value: 'Credit Note Issued', label: 'Credit Note Issued' }
  ];

  // Financial Year Options (Copied from admin-invoice logic or simplified)
  const financialYearOptions = useMemo(() => {
      // Generate last 5 years
      const options = [{ value: 'all', label: 'Select Financial Year' }];
      const currentYear = 2025;
      for (let i = 0; i < 5; i++) {
        const start = currentYear - i;
        const end = start + 1;
        options.push({ value: `${start}-${end}`, label: `FY ${start}-${String(end).slice(-2)}` });
      }
      return options;
  }, []);

  // Bill Category State
  const billCategoryParam = searchParams.get("billCategory") || "";
  const [billCategory, setBillCategory] = useState(billCategoryParam);
  const billCategoryOptions = ['', 'Service', 'Supply', 'ROW', 'AMC', 'Restoration Service', 'Restoration Supply', 'Restoration Row', 'Spares', 'Training'];

  // Is Filter Active
  const isFilterActive = useMemo(() => {
    return (
        project !== 'All Projects' && project !== 'all' || // Handle both defaults if needed
        state !== 'All States' && state !== 'all' ||
        financialYear !== 'all' ||
        billCategory !== '' ||
        (statusFilter.length > 0 && statusFilter[0] !== 'all') ||
        (dateRange[0] !== null)
    );
  }, [project, state, financialYear, statusFilter, dateRange, billCategory]);


  // Fetch all invoices
  useEffect(() => {
    const fetchInvoices = async () => {
      try {
        const token = Cookies.get("token");
        const res = await axios.get("/api/v1/invoices", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        setInvoices(Array.isArray(res.data) ? res.data : []);
      } catch {
        notifyError("Failed to load invoice details");
      } finally {
        setLoading(false);
      }
    };
    fetchInvoices();
  }, []);

  // Update URL
  useEffect(() => {
      const params = new URLSearchParams();
      if (project !== 'All Projects' && project !== 'all') params.set("project", project);
      if (state !== 'All States' && state !== 'all') params.set("state", state);
      if (statusFilter.length > 0 && statusFilter[0] !== 'all') params.set("status", statusFilter[0]);
      if (financialYear !== 'all') params.set("financialYear", financialYear);
      if (billCategory) params.set("billCategory", billCategory);
      if (dateRange[0] && dateRange[1]) {
          params.set("dateRange", `${dateRange[0].toISOString()},${dateRange[1].toISOString()}`);
      }
      // preserve dateType if present
      if (dateType) params.set("date", dateType);
      setSearchParams(params);
  }, [project, state, statusFilter, financialYear, dateRange, dateType, billCategory, setSearchParams]);


  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 30;

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [project, state, statusFilter, financialYear, dateRange, search, billCategory]);

  const handleClearFilters = () => {
    setProject('All Projects');
    setState('All States');
    setFinancialYear('all');
    setStatusFilter(['all']); 
    setDateRange([null, null]);
    setBillCategory('');
    setSearch('');
  };

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // 1. Project
      if (project !== 'All Projects' && project !== 'all') {
         // Assuming project is string or array
         const p = project; // clean var
         if (Array.isArray(inv.project)) {
             if (!inv.project.includes(p)) return false;
         } else {
             if (inv.project !== p) return false;
         }
      }
      
      // 2. State
      if (state !== 'All States' && state !== 'all') {
          if (inv.state !== state) return false;
      }

      // Bill Category Filter
      if (billCategory && inv.mybillCategory !== billCategory) return false;

      // 3. Status
      if (statusFilter.length > 0 && statusFilter[0] !== 'all') {
          if (inv.status !== statusFilter[0]) return false;
      }

      // 4. Financial Year
      if (financialYear !== 'all') {
          const [startStr, endStr] = financialYear.split('-');
          const startYear = parseInt(startStr);
          const endYear = parseInt(endStr);
          // Logic for FY: Apr 1 startYear to Mar 31 endYear
           // Use invoiceDate
           if (!inv.invoiceDate) return false;
           const d = new Date(inv.invoiceDate);
           const fyStart = new Date(`${startYear}-04-01`);
           const fyEnd = new Date(`${endYear}-03-31`);
           fyEnd.setHours(23, 59, 59, 999); // End of day
           if (d < fyStart || d > fyEnd) return false;
      }

      // 5. Date Range
      if (dateRange[0] && dateRange[1]) {
          const targetDateStr = (dateType === 'submissionDate') ? inv.submissionDate : inv.invoiceDate;
           
          const dVal = targetDateStr ? new Date(targetDateStr).getTime() : null;
          if (!dVal || isNaN(dVal)) return false;
          
          const start = new Date(dateRange[0]);
          start.setHours(0,0,0,0);
          const end = new Date(dateRange[1]);
          end.setHours(23,59,59,999);
          if (dVal < start.getTime() || dVal > end.getTime()) return false;
      }

      // 6. Search
      if (search) {
         if (!String(inv.invoiceNumber || '').toLowerCase().includes(search.toLowerCase())) return false;
      }

      return true;
    });
  }, [invoices, project, state, statusFilter, financialYear, dateRange, search, financialYearOptions, dateType, billCategory]);


  const handleExport = () => {
    try {
      const exportData = (filteredInvoices || []).map((inv: any) => ({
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
      const filename = `overdue_invoices_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(wb, filename);
      notifySuccess(`Exported ${exportData.length} invoice(s)`);
    } catch (error) {
      console.error("Export failed", error);
      notifyError("Failed to export invoices");
    }
  };

  const paginatedInvoices = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredInvoices.slice(start, start + itemsPerPage);
  }, [filteredInvoices, currentPage]);

  const totalPages = Math.ceil(filteredInvoices.length / itemsPerPage);


  return (
    <Stack>
      <LoadingOverlay visible={loading} />
      {/* Header Section */}
      <Group justify="space-between" align="flex-start" mb="md">
        <Stack gap="xs">
          <Group gap="xs">
           <Stack gap="xs">
  <Title order={2}>Overdue Invoices</Title>
  

  {/* {(project !== 'All Projects' && project !== 'all') && (
    <Badge color="blue" size="lg" variant="filled">
      {project}
    </Badge>
  )} */}
</Stack>
          </Group>
          <Text c="dimmed" size="sm">
            View and track invoices. Use filters to narrow down to overdue/under process.
          </Text>
            <Text size="sm" c="dimmed" fw={500}>
    Number of invoices available : {filteredInvoices.length}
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

      {/* Filters Section */}
      <Group gap="sm">
        <TextInput
          placeholder="Search invoice number..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          style={{ width: "200px" }}
        />
         <DashboardFilters
              project={project}
              setProject={setProject}
              projectOptions={projectOptions}
              state={state}
              setState={setState}
              stateOptions={stateOptions}
              financialYear={financialYear}
              setFinancialYear={setFinancialYear}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              financialYearOptions={financialYearOptions as any}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              statusOptionsList={statusOptionsList}
              dateRange={dateRange}
              setDateRange={setDateRange}
              isFilterActive={isFilterActive}
              onClearFilters={handleClearFilters}
              billCategory={billCategory}
              setBillCategory={setBillCategory}
              billCategoryOptions={billCategoryOptions}
            />
            <Button variant="outline" onClick={handleExport} leftSection={<IconDownload size={14} />}>
                Export
            </Button>
      </Group>
      {filteredInvoices.length > 0 ? (
        <>
        <Table striped highlightOnHover withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Invoice No.</Table.Th>
              <Table.Th>Invoice Date</Table.Th>
              <Table.Th>Submission Date</Table.Th>
              <Table.Th>Basic Amount (₹)</Table.Th>
              <Table.Th>GST Amount (₹)</Table.Th>
              <Table.Th>Total Amount (₹)</Table.Th>
              <Table.Th>Total Deduction (₹)</Table.Th>
              <Table.Th>Net Payable (₹)</Table.Th>
              <Table.Th>Amount Paid (₹)</Table.Th>
              <Table.Th>Balance (₹)</Table.Th>
              <Table.Th>Status</Table.Th> {/* Added Status Column */}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {paginatedInvoices.map((invoice) => {
              // Calculate values (fallbacks to 0 if missing)
              const basicAmount = Number(invoice.basicAmount ?? 0);
              const gstAmount = Number(invoice.gstAmount ?? 0);
              const totalAmount = Number(invoice.totalAmount ?? 0);
              const totalDeduction = Number(invoice.totalDeduction ?? 0);
              const netPayable = Number(invoice.netPayable ?? 0);
              const amountPaid = Number(invoice.amountPaidByClient ?? 0);
              const balance = Number(invoice.balance ?? 0);
              return (
                <Table.Tr key={invoice.id}>
                  <Table.Td>
                     <Link
                          to={`/admin-invoice/${encodeURIComponent(invoice.id || "")}`}
                        style={{ color: "#1c7ed6", textDecoration: "none", cursor: "pointer" }}
                      >
                      {invoice.invoiceNumber || "-"}
                    </Link>
                  </Table.Td>
                  <Table.Td>{formatDateToLong(invoice.invoiceDate)}</Table.Td>
                  <Table.Td>{formatDateToLong(invoice.submissionDate)}</Table.Td>
                  <Table.Td>₹{formatMoney(basicAmount)}</Table.Td>
                  <Table.Td>₹{formatMoney(gstAmount)}</Table.Td>
                  <Table.Td>₹{formatMoney(totalAmount)}</Table.Td>
                  <Table.Td>₹{formatMoney(totalDeduction)}</Table.Td>
                  <Table.Td>₹{formatMoney(netPayable)}</Table.Td>
                  <Table.Td>₹{formatMoney(amountPaid)}</Table.Td>
                  <Table.Td>₹{formatMoney(balance)}</Table.Td>
                   <Table.Td>
                       <Badge
                            color={
                              invoice.status === "Paid"
                                ? "#20c997"
                                : invoice.status === "Under process"
                                ? "#228be6"
                                : invoice.status === "Cancelled"
                                ? "#fa5252"
                                : "#FFBF00"
                            }
                          >
                        {invoice.status || "-"}
                      </Badge>
                   </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
            <Group justify="center" mt="md" pb="md">
            <Pagination total={totalPages} value={currentPage} onChange={setCurrentPage} />
        </Group>
        </>
      ) : (
        <Text ta="center" mt="lg" c="dimmed">
          No invoices found matching filters.
        </Text>
      )}
    </Stack>
  );
}