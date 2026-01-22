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
  ScrollArea,
} from "@mantine/core";
import { IconArrowLeft, IconDownload } from "@tabler/icons-react";
import * as XLSX from "xlsx";
import { notifySuccess } from '../lib/utils/notify';
import axios from "axios";
import Cookies from "js-cookie";
import { notifyError } from "../lib/utils/notify";
import DashboardFilters from "../components/DashboardFilters";

function formatDateToLong(dateInput) {
  if (!dateInput) return "-";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "-";
  const day = date.getDate();
  const month = date.toLocaleString("en-US", { month: "long" });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

const formatMoney = (val) => {
  const n = Number(val ?? 0);
  if (isNaN(n)) return "0.00";
  return n.toFixed(2);
};

export default function PandingAmountDetails() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Query param defaults
  const projectParam = searchParams.get("project") || "all";
  const stateParam = searchParams.get("state") || "all";
  // For status, this page defaults to "all" unless specified. 
  // However, the page logic implicitly filters for balance > 0.
  const statusParam = searchParams.get("status"); 
  const financialYearParam = searchParams.get("financialYear") || "all";
  const dateRangeParam = searchParams.get("dateRange");

  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  
  // DashboardFilters State
  const [project, setProject] = useState(projectParam === 'all' ? 'All Projects' : projectParam);
  const [state, setState] = useState(stateParam === 'all' ? 'All States' : stateParam);
  const [financialYear, setFinancialYear] = useState(financialYearParam);
  const [statusFilter, setStatusFilter] = useState<string[]>(statusParam && statusParam !== 'all' ? [statusParam] : ['all']);

  const initialDateRange: [Date | null, Date | null] = useMemo(() => {
    if (dateRangeParam) {
      const parts = dateRangeParam.split(',');
      if (parts.length === 2) {
        const start = new Date(parts[0]);
        const end = new Date(parts[1]);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
          return [start, end];
        }
      }
    }
    return [null, null];
  }, [dateRangeParam]);

  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>(initialDateRange);

  // Financial Year Options
  const financialYearOptions = useMemo(() => {
    function getFinancialYearOptions(currentYear = 2025, count = 5) {
        const options = [{ value: 'all', label: 'Select Financial Year', range: null }];
        for (let i = 0; i < count; i++) {
            const startYear = currentYear - i;
            const endYear = startYear + 1;
            const label = `FY ${startYear}-${String(endYear).slice(-2)}`;
            const range = [
            new Date(`${startYear}-04-01T00:00:00.000Z`),
            new Date(`${endYear}-03-31T23:59:59.999Z`)
            ];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            options.push({ value: `${startYear}-${endYear}`, label, range } as any);
        }
        return options;
    }
    return getFinancialYearOptions(2025, 5);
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
    .filter(p => p && p !== 'all')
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
    .filter(s => s && s !== 'all')
    .map((s) => ({ value: s as string, label: s as string }));
    return [
      { value: 'all', label: 'All States' },
      ...states
    ];
  }, [invoices]);


  // Status options (consistent list)
  const statusOptionsList = [
    { value: 'all', label: 'Status' },
    { value: 'Paid', label: 'Paid' },
    { value: 'Under process', label: 'Under process' },
    { value: 'Credit Note Issued', label: 'Credit Note Issued' },
    { value: 'Cancelled', label: 'Cancelled' },
  ];

  // Bill Category State
  const billCategoryParam = searchParams.get("billCategory") || "";
  const [billCategory, setBillCategory] = useState(billCategoryParam);
  const billCategoryOptions = ['', 'Service', 'Supply', 'ROW', 'AMC', 'Restoration Service', 'Restoration Supply', 'Restoration Row', 'Spares', 'Training'];

  const handleClearFilters = () => {
    setProject('All Projects');
    setState('All States');
    setFinancialYear('all');
    setStatusFilter(['all']);
    setDateRange([null, null]);
    setBillCategory('');
  };

  const isFilterActive = useMemo(() => {
    return (
        project !== 'All Projects' ||
        state !== 'All States' ||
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

  // Filter invoices: balance > 0 and match filters
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Only show invoices with pending balance
      const balance = Number(inv.balance ?? inv.netPayable ?? 0) - Number(inv.amountPaidByClient ?? 0);
      if (!(balance > 0)) return false;

      // Project filter
      if (project && project !== 'all' && project !== 'All Projects') {
         if (Array.isArray(inv.project)) {
             if (!inv.project.some((p: any) => p === project)) return false;
         } else {
             if (inv.project !== project) return false;
         }
      }
      
      // State filter
      if (state && state !== 'all' && state !== 'All States' && inv.state !== state) return false;
      
      // Bill Category Filter
      if (billCategory && inv.mybillCategory !== billCategory) return false;

      // Status filter
      if (statusFilter && statusFilter.length > 0 && statusFilter[0] !== 'all') {
          if (!statusFilter.includes(inv.status)) return false;
      }

       // Financial Year Filter
       if (financialYear !== 'all') {
        const fy = financialYearOptions.find(opt => opt.value === financialYear);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (fy && (fy as any).range) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const range = (fy as any).range as Date[];
          const invDate = inv.invoiceDate ? new Date(inv.invoiceDate).getTime() : null;
          if (!invDate || isNaN(invDate)) return false;
          if (invDate < range[0].getTime() || invDate > range[1].getTime()) return false;
        }
      }

      // Date Range Filter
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
  }, [invoices, project, state, statusFilter, financialYear, dateRange, search, financialYearOptions, billCategory]);

  // Update URL query params on filter change
  useEffect(() => {
    const params = new URLSearchParams(); 
    if (project !== 'All Projects') params.set("project", project);
    if (state !== 'All States') params.set("state", state);
    if (statusFilter.length > 0 && statusFilter[0] !== 'all') params.set("status", statusFilter[0]);
    if (financialYear !== 'all') params.set("financialYear", financialYear);
    if (billCategory) params.set("billCategory", billCategory);
    if (dateRange[0] && dateRange[1]) {
        params.set("dateRange", `${dateRange[0].toISOString()},${dateRange[1].toISOString()}`);
    }

    setSearchParams(params);
  }, [project, state, statusFilter, financialYear, dateRange, billCategory, setSearchParams]);

  // Handle Export
  const handleExport = () => {
    try {
      const exportData = (filteredInvoices || []).map((inv) => ({
        "Invoice Number": inv.invoiceNumber ?? "",
        "Invoice Date": inv.invoiceDate ? formatDateToLong(inv.invoiceDate) : "",
        "Project": Array.isArray(inv.project) ? inv.project.join(", ") : inv.project ?? "",
        "State": inv.state ?? "",
        "Invoice Basic Amount": inv.basicAmount ?? inv.invoiceBasicAmount ?? 0,
        "GST Amount": inv.gstAmount ?? inv.invoiceGstAmount ?? 0,
        "Total Amount": inv.totalAmount ?? 0,
        "Net Payable": inv.netPayable ?? 0,
        "Amount Paid By Client": inv.amountPaidByClient ?? 0,
        "Balance": (Number(inv.balance ?? inv.netPayable ?? 0) - Number(inv.amountPaidByClient ?? 0)),
        "Status": inv.status ?? "",
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Pending Invoices");
      const filename = `pending_invoices_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(wb, filename);
      notifySuccess(`Exported ${exportData.length} invoice(s)`);
    } catch (error) {
      console.error("Export failed", error);
      notifyError("Failed to export invoices");
    }
  };

  return (
    <Stack>
      <LoadingOverlay visible={loading} />
      {/* Header Section */}
      <Group justify="space-between" align="flex-start" mb="md">
        <Stack gap="xs">
          <Group gap="xs">
           <Stack gap="xs">
  <Title order={2}>Pending Amount Details</Title>



  {/* {project && project !== 'All Projects' && (
    <Badge color="blue" size="lg" variant="filled">
      {project}
    </Badge>
  )} */}
</Stack>
          </Group>
          <Text c="dimmed" size="sm">
            View all invoices with a pending balance. Use the filters to refine the results.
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
        {/* <TextInput
          placeholder="Search invoice number..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          style={{ width: "200px" }}
        /> */}
        <DashboardFilters
            project={project}
            setProject={setProject}
            projectOptions={projectOptions.map(p => p.label)}
            state={state}
            setState={setState}
            stateOptions={stateOptions.map(s => s.label)}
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
            noWrap
            billCategory={billCategory}
            setBillCategory={setBillCategory}
            billCategoryOptions={billCategoryOptions}
        />
        <Button variant="outline" onClick={handleExport} leftSection={<IconDownload size={14} />}>
            Export
        </Button>
      </Group>
      {filteredInvoices.length > 0 ? (
        <ScrollArea h={500}>
          <Table striped highlightOnHover withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Invoice No.</Table.Th>
                <Table.Th>Invoice Date</Table.Th>
                <Table.Th>Project</Table.Th>
                <Table.Th>State</Table.Th>
                <Table.Th>Basic Amount (₹)</Table.Th>
                <Table.Th>GST Amount (₹)</Table.Th>
                <Table.Th>Total Amount (₹)</Table.Th>
                <Table.Th>Net Payable (₹)</Table.Th>
                <Table.Th>Amount Paid (₹)</Table.Th>
                <Table.Th>Balance (₹)</Table.Th>
                <Table.Th>Status</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {filteredInvoices.map((invoice) => {
                const basicAmount = Number(invoice.basicAmount ?? invoice.invoiceBasicAmount ?? 0);
                const gstAmount = Number(invoice.gstAmount ?? invoice.invoiceGstAmount ?? 0);
                const totalAmount = Number(invoice.totalAmount ?? 0);
                // const totalDeduction = Number(invoice.totalDeduction ?? 0);
                const netPayable = Number(invoice.netPayable ?? 0);
                const amountPaid = Number(invoice.amountPaidByClient ?? 0);
                const balance = Number(invoice.balance ?? invoice.netPayable ?? 0) - Number(invoice.amountPaidByClient ?? 0);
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
                    <Table.Td>{invoice.project || '-'}</Table.Td>
                    <Table.Td>{invoice.state || '-'}</Table.Td>
                    <Table.Td>₹{formatMoney(basicAmount)}</Table.Td>
                    <Table.Td>₹{formatMoney(gstAmount)}</Table.Td>
                    <Table.Td>₹{formatMoney(totalAmount)}</Table.Td>
                    <Table.Td>₹{formatMoney(netPayable)}</Table.Td>
                    <Table.Td>₹{formatMoney(amountPaid)}</Table.Td>
                    <Table.Td>₹{formatMoney(balance)}</Table.Td>
                    <Table.Td>
                      <Badge color={
                        invoice.status === "Paid"
                          ? "#20c997"
                          : invoice.status === "Under process"
                          ? "#228be6"
                          : invoice.status === "Cancelled"
                          ? "#fa5252"
                          : "#FFBF00"
                      }>
                        {invoice.status || "-"}
                      </Badge>
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      ) : (
        <Text ta="center" mt="lg" c="dimmed">
          No invoices found.
        </Text>
      )}
    </Stack>
  );
}