package com.taskmanager.dto;

import java.time.LocalDate;

import lombok.Data;

@Data
public class TaskRequest {
    private String title;
    private String status;
    private LocalDate dueDate;
    private Long assignedToId;
    private Long projectId;
}
